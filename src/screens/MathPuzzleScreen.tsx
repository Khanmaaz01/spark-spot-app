import React, { ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  LayoutChangeEvent,
  Modal,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Line, Path, Polygon } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { AnimatedBackground } from '../components/AnimatedBackground';
import { AdBannerBar } from '../components/AdManager';
import {
  ChallengeFailedModal,
  ExitConfirmModal,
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

type Props = NativeStackScreenProps<RootStackParamList, 'MathPuzzle'>;

const TUBE_CAPACITY = 4;

const WATER_PALETTE = [
  { id: 0, fill: '#D93829', top: '#F06553', label: 'Crimson' },
  { id: 1, fill: '#2563EB', top: '#60A5FA', label: 'Ocean' },
  { id: 2, fill: '#EAB308', top: '#FDE047', label: 'Gold' },
  { id: 3, fill: '#16A34A', top: '#4ADE80', label: 'Emerald' },
  { id: 4, fill: '#9333EA', top: '#C084FC', label: 'Violet' },
  { id: 5, fill: '#EA580C', top: '#FB923C', label: 'Amber' },
  { id: 6, fill: '#0891B2', top: '#22D3EE', label: 'Aqua' },
  { id: 7, fill: '#DB2777', top: '#F472B6', label: 'Rose' },
  { id: 8, fill: '#65A30D', top: '#A3E635', label: 'Lime' },
  { id: 9, fill: '#4338CA', top: '#818CF8', label: 'Indigo' },
  { id: 10, fill: '#0D9488', top: '#5EEAD4', label: 'Teal' },
  { id: 11, fill: '#475569', top: '#94A3B8', label: 'Slate' },
];

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const COLOR_SORT_TIERS = [
  { maxStage: 2, colorCount: 3, emptyTubes: 2, startMoves: 24, endMoves: 22, label: 'EASY' },
  { maxStage: 6, colorCount: 4, emptyTubes: 2, startMoves: 36, endMoves: 32, label: 'MEDIUM' },
  { maxStage: 14, colorCount: 5, emptyTubes: 2, startMoves: 46, endMoves: 42, label: 'MEDIUM' },
  { maxStage: 25, colorCount: 6, emptyTubes: 2, startMoves: 58, endMoves: 52, label: 'HARD' },
  { maxStage: 40, colorCount: 7, emptyTubes: 2, startMoves: 72, endMoves: 64, label: 'HARD' },
  { maxStage: 60, colorCount: 8, emptyTubes: 2, startMoves: 84, endMoves: 76, label: 'EXPERT' },
  { maxStage: 90, colorCount: 9, emptyTubes: 2, startMoves: 98, endMoves: 88, label: 'EXPERT' },
  { maxStage: Infinity, colorCount: 10, emptyTubes: 2, startMoves: 112, endMoves: 102, label: 'MASTER' },
] as const;

function getColorSortConfig(level: number, stageId: number) {
  const globalStage = (level - 1) * STAGES_PER_LEVEL + stageId;
  let prevMax = 0;
  for (const tier of COLOR_SORT_TIERS) {
    if (globalStage <= tier.maxStage) {
      const span = Number.isFinite(tier.maxStage) ? Math.max(1, tier.maxStage - prevMax - 1) : 30;
      const progress = Math.min(1, (globalStage - prevMax - 1) / span);
      const baseMoves = Math.round(tier.startMoves - progress * (tier.startMoves - tier.endMoves));
      const stageOffset = ((globalStage % 4) - 1.5) * 2; // cycles -1, +1, +3, -3 so adjacent stages differ
      const moveLimit = Math.max(tier.colorCount * 6 + 4, Math.round(baseMoves + stageOffset));
      return {
        colorCount: tier.colorCount,
        emptyTubes: tier.emptyTubes,
        moveLimit,
        label: tier.label,
        globalStage,
      };
    }
    prevMax = tier.maxStage;
  }
  return { colorCount: 10, emptyTubes: 2, moveLimit: 108, label: 'MASTER', globalStage };
}

function isTubeSolved(tube: number[]): boolean {
  return tube.length === TUBE_CAPACITY && tube.every((c) => c === tube[0]);
}

function isBoardSolved(tubes: number[][]): boolean {
  return tubes.every((t) => t.length === 0 || isTubeSolved(t));
}

function buildColorSortStage(level: number, stageId: number) {
  const cfg = getColorSortConfig(level, stageId);
  const rng = createRng((cfg.globalStage * 2654435761 + 59) >>> 0);

  // Shuffle the full palette per stage so each stage gets a distinct set of colors
  const paletteIndices = Array.from({ length: WATER_PALETTE.length }, (_, i) => i);
  for (let i = paletteIndices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [paletteIndices[i], paletteIndices[j]] = [paletteIndices[j], paletteIndices[i]];
  }
  const colorIds = paletteIndices.slice(0, cfg.colorCount);

  let tubes: number[][] = [];
  for (let attempt = 0; attempt < 25; attempt++) {
    const pool: number[] = [];
    colorIds.forEach((cid) => {
      for (let k = 0; k < TUBE_CAPACITY; k++) pool.push(cid);
    });
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    tubes = [];
    for (let t = 0; t < cfg.colorCount; t++) {
      tubes.push(pool.slice(t * TUBE_CAPACITY, (t + 1) * TUBE_CAPACITY));
    }
    for (let e = 0; e < cfg.emptyTubes; e++) {
      tubes.push([]);
    }
    const anySolved = tubes.some((t) => isTubeSolved(t));
    if (!anySolved && isColorSortSolvable(tubes)) break;
  }

  return { cfg, tubes };
}

function findFirstSolvingMove(initialTubes: number[][]): [number, number] | null {
  if (isBoardSolved(initialTubes)) return null;
  const visited = new Set<string>();
  let nodes = 0;
  const MAX_NODES = 2500;
  let firstMove: [number, number] | null = null;

  const dfs = (state: number[][], depth: number): boolean => {
    if (isBoardSolved(state)) return true;
    if (++nodes > MAX_NODES) return false;
    const key = state
      .map((t) => t.join(','))
      .sort()
      .join('|');
    if (visited.has(key)) return false;
    visited.add(key);

    const moves: { from: number; to: number; score: number }[] = [];
    let usedEmpty = false;
    for (let i = 0; i < state.length; i++) {
      const src = state[i];
      if (src.length === 0 || isTubeSolved(src)) continue;
      const srcAllSame = src.every((c) => c === src[0]);
      const top = src[src.length - 1];
      let runLen = 1;
      for (let k = src.length - 2; k >= 0 && src[k] === top; k--) runLen++;

      for (let j = 0; j < state.length; j++) {
        if (i === j) continue;
        const dst = state[j];
        if (!canPourWater(src, dst)) continue;
        if (dst.length === 0) {
          if (srcAllSame || usedEmpty) continue;
          usedEmpty = true;
          moves.push({ from: i, to: j, score: 1 });
        } else {
          const dstAllSame = dst.every((c) => c === dst[0]);
          const space = TUBE_CAPACITY - dst.length;
          const fullRun = srcAllSame || space >= runLen;
          const completesTube = dstAllSame && dst.length + runLen >= TUBE_CAPACITY;
          const score = !fullRun ? 0 : completesTube ? 4 : dstAllSame ? 3 : 2;
          moves.push({ from: i, to: j, score });
        }
      }
    }

    moves.sort((a, b) => b.score - a.score);
    for (const m of moves) {
      const next = state.map((t) => [...t]);
      const color = next[m.from].pop()!;
      next[m.to].push(color);
      while (
        next[m.from].length > 0 &&
        next[m.to].length < TUBE_CAPACITY &&
        next[m.from][next[m.from].length - 1] === color
      ) {
        next[m.to].push(next[m.from].pop()!);
      }
      if (dfs(next, depth + 1)) {
        if (depth === 0) firstMove = [m.from, m.to];
        return true;
      }
    }
    return false;
  };

  dfs(
    initialTubes.map((t) => [...t]),
    0
  );
  return firstMove;
}

function isColorSortSolvable(initialTubes: number[][]): boolean {
  return isBoardSolved(initialTubes) || findFirstSolvingMove(initialTubes) !== null;
}

function hasAnyValidMove(tubes: number[][]): boolean {
  for (let i = 0; i < tubes.length; i++) {
    if (tubes[i].length === 0 || isTubeSolved(tubes[i])) continue;
    for (let j = 0; j < tubes.length; j++) {
      if (i === j) continue;
      if (canPourWater(tubes[i], tubes[j])) return true;
    }
  }
  return false;
}

function rearrangeUnsolvedTubes(currentTubes: number[][]): number[][] {
  const solvedIndices = new Set<number>();
  const unsolvedIndices: number[] = [];
  const pool: number[] = [];

  currentTubes.forEach((tube, idx) => {
    if (isTubeSolved(tube)) {
      solvedIndices.add(idx);
    } else {
      unsolvedIndices.push(idx);
      pool.push(...tube);
    }
  });

  if (unsolvedIndices.length === 0 || pool.length === 0) return currentTubes;

  // Try preserving current tube fill counts first, then fall back to consolidating into full tubes + empty
  for (let attempt = 0; attempt < 40; attempt++) {
    const shuffled = [...pool];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    const candidate = currentTubes.map((t) => [...t]);
    let cursor = 0;
    if (attempt < 25) {
      for (const idx of unsolvedIndices) {
        const len = currentTubes[idx].length;
        candidate[idx] = shuffled.slice(cursor, cursor + len);
        cursor += len;
      }
    } else {
      for (const idx of unsolvedIndices) {
        const take = Math.min(TUBE_CAPACITY, shuffled.length - cursor);
        candidate[idx] = shuffled.slice(cursor, cursor + take);
        cursor += take;
      }
    }

    const newlySolved = unsolvedIndices.some((idx) => isTubeSolved(candidate[idx]));
    if (!newlySolved && hasAnyValidMove(candidate) && isColorSortSolvable(candidate)) {
      return candidate;
    }
  }

  // Guaranteed fallback: pack into full tubes + empty tubes so at least one move is always available
  const fallback = currentTubes.map((t) => [...t]);
  let cursor = 0;
  for (const idx of unsolvedIndices) {
    const take = Math.min(TUBE_CAPACITY, pool.length - cursor);
    fallback[idx] = pool.slice(cursor, cursor + take);
    cursor += take;
  }
  return fallback;
}

function canPourWater(fromTube: number[], toTube: number[]): boolean {
  if (fromTube.length === 0) return false;
  if (toTube.length >= TUBE_CAPACITY) return false;
  if (toTube.length === 0) return true;
  return fromTube[fromTube.length - 1] === toTube[toTube.length - 1];
}

interface ActivePourState {
  fromIdx: number;
  toIdx: number;
  dx: number;
  dy: number;
  tiltDeg: number;
  color: string;
  colorTop: string;
  pourCount: number;
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  streamActive: boolean;
}

interface WaterTubeProps {
  tube: number[];
  tubeW: number;
  tubeH: number;
  layerH: number;
  isSelected: boolean;
  pourAnim: ActivePourState | null;
  incomingFill: { color: string; colorTop: string; count: number } | null;
  justPouredColor: string | null;
  solved: boolean;
  accentRed: string;
  unlockedTile: string;
  unlockedBorder: string;
  cardBg: string;
  tubeSkin: 'crystal' | 'neon' | 'default';
  capSkin: 'gold' | 'bamboo' | 'neon' | 'default';
  shakeKey: number;
  onLayoutTube?: (e: LayoutChangeEvent) => void;
  setTubeRef?: (el: ComponentRef<typeof Pressable> | null) => void;
  onPress: () => void;
}

const WaterTube: React.FC<WaterTubeProps> = ({
  tube,
  tubeW,
  tubeH,
  layerH,
  isSelected,
  pourAnim,
  incomingFill,
  justPouredColor,
  solved,
  accentRed,
  unlockedTile,
  unlockedBorder,
  cardBg,
  tubeSkin,
  capSkin,
  shakeKey,
  onLayoutTube,
  setTubeRef,
  onPress,
}) => {
  const liftX = useSharedValue(0);
  const liftY = useSharedValue(0);
  const tilt = useSharedValue(0);
  const popScale = useSharedValue(1);
  const fillProgress = useSharedValue(0);
  const drainProgress = useSharedValue(0);
  const shakeX = useSharedValue(0);

  useEffect(() => {
    if (shakeKey === 0) return;
    shakeX.set(
      withSequence(
        withTiming(-10, { duration: 130 }),
        withTiming(10, { duration: 130 }),
        withTiming(-8, { duration: 130 }),
        withTiming(8, { duration: 130 }),
        withTiming(-6, { duration: 130 }),
        withTiming(6, { duration: 130 }),
        withTiming(-3, { duration: 110 }),
        withTiming(0, { duration: 110 })
      )
    );
    popScale.set(
      withSequence(
        withTiming(0.94, { duration: 420 }),
        withDelay(460, withSpring(1.08, { damping: 10, stiffness: 160 })),
        withSpring(1, { damping: 12, stiffness: 180 })
      )
    );
  }, [shakeKey, shakeX, popScale]);

  useEffect(() => {
    if (pourAnim) {
      liftX.set(withTiming(pourAnim.dx, { duration: 190 }));
      liftY.set(withTiming(pourAnim.dy, { duration: 190 }));
      tilt.set(withTiming(pourAnim.tiltDeg, { duration: 190 }));
      return;
    }
    liftX.set(withSpring(0, { damping: 16, stiffness: 190 }));
    liftY.set(withSpring(isSelected ? -14 : 0, { damping: 14, stiffness: 220 }));
    tilt.set(withSpring(isSelected ? -7 : 0, { damping: 14, stiffness: 200 }));
  }, [isSelected, pourAnim, liftX, liftY, tilt]);

  const isStreamPouringOut = Boolean(pourAnim?.streamActive);
  useEffect(() => {
    if (isStreamPouringOut) {
      drainProgress.set(0);
      drainProgress.set(withTiming(1, { duration: 300 }));
    } else {
      drainProgress.set(0);
    }
  }, [isStreamPouringOut, drainProgress]);

  useEffect(() => {
    if (incomingFill) {
      fillProgress.set(0);
      fillProgress.set(withTiming(1, { duration: 300 }));
    } else {
      fillProgress.set(0);
    }
  }, [incomingFill, fillProgress]);

  useEffect(() => {
    if (justPouredColor) {
      popScale.set(
        withSequence(
          withTiming(1.06, { duration: 100 }),
          withSpring(1, { damping: 12, stiffness: 220 })
        )
      );
    }
  }, [justPouredColor, popScale]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: liftX.value + shakeX.value },
      { translateY: liftY.value },
      { rotate: `${tilt.value}deg` },
      { scale: popScale.value },
    ],
  }));

  const incomingHeightStyle = useAnimatedStyle(() => ({
    height: (incomingFill ? incomingFill.count * layerH : 0) * fillProgress.value,
  }));

  const drainHeightStyle = useAnimatedStyle(() => ({
    height: (pourAnim ? pourAnim.pourCount * layerH : 0) * (1 - drainProgress.value),
  }));

  const drainingCount = isStreamPouringOut && pourAnim ? pourAnim.pourCount : 0;
  const staticCount = drainingCount > 0 ? Math.max(0, tube.length - drainingCount) : tube.length;

  const tubeBgColor =
    tubeSkin === 'crystal'
      ? 'rgba(224, 242, 254, 0.42)'
      : tubeSkin === 'neon'
        ? 'rgba(30, 27, 75, 0.78)'
        : unlockedTile;
  const baseBorderColor =
    tubeSkin === 'crystal'
      ? '#38BDF8'
      : tubeSkin === 'neon'
        ? '#A855F7'
        : unlockedBorder;
  const activeBorderColor = isSelected ? accentRed : solved ? '#16A34A' : baseBorderColor;
  const capTopColors =
    capSkin === 'gold'
      ? { backgroundColor: '#FACC15', borderColor: '#854D0E' }
      : capSkin === 'bamboo'
        ? { backgroundColor: '#86EFAC', borderColor: '#166534' }
        : capSkin === 'neon'
          ? { backgroundColor: '#22D3EE', borderColor: '#6366F1' }
          : null;
  const capNeckColors =
    capSkin === 'gold'
      ? { backgroundColor: '#CA8A04', borderColor: '#854D0E' }
      : capSkin === 'bamboo'
        ? { backgroundColor: '#22C55E', borderColor: '#166534' }
        : capSkin === 'neon'
          ? { backgroundColor: '#6366F1', borderColor: '#4F46E5' }
          : null;

  const isCrystal = tubeSkin === 'crystal';
  const isNeon = tubeSkin === 'neon';
  const isCustomShape = isCrystal || isNeon;
  const bodyW = tubeW;
  const bodyRadius = isCustomShape ? 0 : 22;
  const waterBottomRadius = isCustomShape ? 0 : 18;
  const neckW = isCrystal
    ? Math.round(tubeW * 0.54)
    : isNeon
      ? Math.round(tubeW * 0.66)
      : tubeW;
  const lipWidth = neckW + 8;
  const lipRadius = isCrystal ? 3 : isNeon ? 3 : 5;
  const lipHeight = isCustomShape ? 8 : 7;

  // SVG mask & outline geometry for Erlenmeyer Crystal Flask & Hex Cyber Flask
  const shoulderLeft = (tubeW - neckW) / 2;
  const shoulderRight = tubeW - shoulderLeft;
  const neckDropY = Math.round(tubeH * 0.16);
  const flareBottomY = Math.round(tubeH * 0.86);
  const baseInset = isCrystal ? 7 : 9;

  const crystalLeftMask = `0,0 ${shoulderLeft},0 ${shoulderLeft},${neckDropY} 2,${flareBottomY} ${baseInset},${tubeH - 1.5} ${baseInset},${tubeH} 0,${tubeH}`;
  const crystalRightMask = `${tubeW},0 ${shoulderRight},0 ${shoulderRight},${neckDropY} ${tubeW - 2},${flareBottomY} ${tubeW - baseInset},${tubeH - 1.5} ${tubeW - baseInset},${tubeH} ${tubeW},${tubeH}`;
  const crystalOutline = isCrystal
    ? `M ${shoulderLeft} 0 L ${shoulderLeft} ${neckDropY} L 2 ${flareBottomY} L ${baseInset} ${tubeH - 1.5} L ${tubeW - baseInset} ${tubeH - 1.5} L ${tubeW - 2} ${flareBottomY} L ${shoulderRight} ${neckDropY} L ${shoulderRight} 0`
    : `M ${shoulderLeft} 0 L ${shoulderLeft} ${neckDropY} L 2 ${Math.round(tubeH * 0.34)} L 2 ${flareBottomY} L ${baseInset} ${tubeH - 1.5} L ${tubeW - baseInset} ${tubeH - 1.5} L ${tubeW - 2} ${flareBottomY} L ${tubeW - 2} ${Math.round(tubeH * 0.34)} L ${shoulderRight} ${neckDropY} L ${shoulderRight} 0`;

  const leftMaskPoints = isCrystal
    ? crystalLeftMask
    : `0,0 ${shoulderLeft},0 ${shoulderLeft},${neckDropY} 2,${Math.round(tubeH * 0.34)} 2,${flareBottomY} ${baseInset},${tubeH - 1.5} ${baseInset},${tubeH} 0,${tubeH}`;
  const rightMaskPoints = isCrystal
    ? crystalRightMask
    : `${tubeW},0 ${shoulderRight},0 ${shoulderRight},${neckDropY} ${tubeW - 2},${Math.round(tubeH * 0.34)} ${tubeW - 2},${flareBottomY} ${tubeW - baseInset},${tubeH - 1.5} ${tubeW - baseInset},${tubeH} ${tubeW},${tubeH}`;

  return (
    <Pressable
      ref={setTubeRef}
      onLayout={onLayoutTube}
      onPress={onPress}
      style={[tubeStyles.tubeTouch, pourAnim && { zIndex: 40 }]}
    >
      <Animated.View style={[tubeStyles.tubeAnimWrap, animStyle]}>
        {/* Bottle Cap when tube is 4/4 solved */}
        {solved && (
          <Animated.View
            entering={FadeInDown.duration(220)}
            pointerEvents="none"
            style={[tubeStyles.corkCapWrap, { width: Math.round(neckW * 0.86) }]}
          >
            <View style={[tubeStyles.corkTop, capTopColors]} />
            <View style={[tubeStyles.corkNeck, capNeckColors]} />
          </Animated.View>
        )}

        {/* Tube Neck Lip */}
        <View
          style={[
            tubeStyles.tubeLip,
            {
              width: lipWidth,
              height: lipHeight,
              borderRadius: lipRadius,
              borderColor: activeBorderColor,
              backgroundColor: tubeBgColor,
              marginBottom: isCustomShape ? 0 : -1,
            },
          ]}
        />

        {/* Glass Tube Body */}
        <View
          style={[
            tubeStyles.tubeBody,
            {
              width: bodyW,
              height: tubeH,
              backgroundColor: tubeBgColor,
              borderColor: activeBorderColor,
              borderWidth: isCustomShape ? 0 : isSelected || solved ? 2.5 : 2,
              borderBottomLeftRadius: bodyRadius,
              borderBottomRightRadius: bodyRadius,
            },
          ]}
        >
          {/* Animated Pouring Splash Stream at top of receiving tube */}
          {justPouredColor && (
            <Animated.View
              entering={FadeInDown.duration(150)}
              pointerEvents="none"
              style={[
                tubeStyles.pourStream,
                { backgroundColor: justPouredColor },
              ]}
            />
          )}

          {/* Stacked Colored Water Layers */}
          {tube.slice(0, staticCount).map((colorId, idx) => {
            const pal = WATER_PALETTE[colorId] ?? WATER_PALETTE[0];
            const isTopLayer = idx === staticCount - 1 && !incomingFill && drainingCount === 0;
            const isBottomLayer = idx === 0;
            return (
              <View
                key={`${idx}_${colorId}`}
                style={[
                  tubeStyles.waterLayer,
                  {
                    height: layerH,
                    backgroundColor: pal.fill,
                    borderBottomLeftRadius: isBottomLayer ? waterBottomRadius : 0,
                    borderBottomRightRadius: isBottomLayer ? waterBottomRadius : 0,
                  },
                ]}
              >
                {isTopLayer && (
                  <View style={[tubeStyles.waterMeniscus, { backgroundColor: pal.top }]} />
                )}
              </View>
            );
          })}

          {/* Smoothly Draining Top Water on Source Tube */}
          {drainingCount > 0 && pourAnim && (
            <Animated.View
              style={[
                tubeStyles.waterLayer,
                { backgroundColor: pourAnim.color },
                staticCount === 0 && {
                  borderBottomLeftRadius: waterBottomRadius,
                  borderBottomRightRadius: waterBottomRadius,
                },
                drainHeightStyle,
              ]}
            >
              <View style={[tubeStyles.waterMeniscus, { backgroundColor: pourAnim.colorTop }]} />
            </Animated.View>
          )}

          {/* Smoothly Rising Water Fill on Receiving Tube */}
          {incomingFill && (
            <Animated.View
              style={[
                tubeStyles.waterLayer,
                { backgroundColor: incomingFill.color },
                staticCount === 0 && {
                  borderBottomLeftRadius: waterBottomRadius,
                  borderBottomRightRadius: waterBottomRadius,
                },
                incomingHeightStyle,
              ]}
            >
              <View style={[tubeStyles.waterMeniscus, { backgroundColor: incomingFill.colorTop }]} />
            </Animated.View>
          )}

          {/* Glass Vertical Shine / Custom Flask Shape Mask + Outline */}
          {isCustomShape ? (
            <Svg
              width={tubeW}
              height={tubeH}
              pointerEvents="none"
              style={StyleSheet.absoluteFill}
            >
              <Polygon points={leftMaskPoints} fill={cardBg} />
              <Polygon points={rightMaskPoints} fill={cardBg} />
              <Path
                d={crystalOutline}
                stroke={activeBorderColor}
                strokeWidth={2.5}
                strokeLinejoin="round"
                fill="none"
              />
              <Line
                x1={shoulderLeft + 4}
                y1={neckDropY + 4}
                x2={baseInset + 5}
                y2={flareBottomY - 4}
                stroke="rgba(255,255,255,0.48)"
                strokeWidth={3}
                strokeLinecap="round"
              />
            </Svg>
          ) : (
            <View pointerEvents="none" style={tubeStyles.glassShine} />
          )}
        </View>
      </Animated.View>
    </Pressable>
  );
};

const tubeStyles = StyleSheet.create({
  tubeTouch: {
    alignItems: 'center',
    paddingTop: 14,
  },
  tubeAnimWrap: {
    alignItems: 'center',
    position: 'relative',
  },
  corkCapWrap: {
    position: 'absolute',
    top: -12,
    alignItems: 'center',
    zIndex: 5,
  },
  corkTop: {
    width: '100%',
    height: 9,
    backgroundColor: '#D4A359',
    borderWidth: 1.5,
    borderColor: '#8C5E2A',
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  corkNeck: {
    width: '78%',
    height: 6,
    backgroundColor: '#B5843D',
    borderLeftWidth: 1.5,
    borderRightWidth: 1.5,
    borderBottomWidth: 1.5,
    borderColor: '#8C5E2A',
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    marginTop: -1,
  },
  tubeLip: {
    height: 7,
    borderRadius: 5,
    borderWidth: 2,
    alignSelf: 'center',
    marginBottom: -2,
    zIndex: 2,
  },
  tubeBody: {
    borderTopWidth: 0,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
    flexDirection: 'column-reverse',
    overflow: 'hidden',
    position: 'relative',
  },
  waterLayer: {
    width: '100%',
    justifyContent: 'flex-start',
  },
  waterMeniscus: {
    width: '100%',
    height: 5,
    opacity: 0.78,
  },
  pourStream: {
    position: 'absolute',
    top: 0,
    alignSelf: 'center',
    width: 8,
    height: 36,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
    opacity: 0.9,
    zIndex: 5,
  },
  pouringOutStream: {
    position: 'absolute',
    top: -6,
    width: 7,
    height: 44,
    borderRadius: 4,
    opacity: 0.9,
    zIndex: 10,
  },
  glassShine: {
    position: 'absolute',
    top: 6,
    bottom: 12,
    left: 6,
    width: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.28)',
  },
  solvedTag: {
    marginTop: 5,
  },
});

export const MathPuzzleScreen: React.FC<Props> = ({ navigation, route }) => {
  const { colors: _themeColors } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const level = route.params?.level ?? 1;
  const stageId = route.params?.stageId ?? 1;
  const {
    coins,
    hintsRemaining,
    hapticsEnabled,
    soundEnabled,
    musicEnabled,
    darkModeEnabled,
    toggleSound,
    toggleMusic,
    toggleHaptics,
    toggleDarkMode,
    activeThemeId,
    equippedCosmetics,
    unlockedGameUpgrades,
    getLevelStats,
    completeStage,
    consumeHint,
  } = useGame();
  const equippedTubeCosmetic = equippedCosmetics['math:TUBE STYLE'] || '';
  const equippedCapCosmetic = equippedCosmetics['math:TUBE CAP'] || '';
  const tubeSkin: 'crystal' | 'neon' | 'default' =
    equippedTubeCosmetic === 'sort_crystal_tube'
      ? 'crystal'
      : equippedTubeCosmetic === 'sort_neon_flask'
        ? 'neon'
        : 'default';
  const capSkin: 'gold' | 'bamboo' | 'neon' | 'default' =
    equippedCapCosmetic === 'sort_gold_cap'
      ? 'gold'
      : equippedCapCosmetic === 'sort_bamboo_cap'
        ? 'bamboo'
        : equippedTubeCosmetic === 'sort_neon_flask'
          ? 'neon'
          : 'default';
  const [soundModalOpen, setSoundModalOpen] = useState(false);
  const gameTheme = getMatchstickTheme(activeThemeId);
  const { width, height } = useWindowDimensions();

  const hasSortPro = unlockedGameUpgrades.includes('math');
  const [initialStage] = useState(() => {
    const built = buildColorSortStage(level, stageId);
    if (hasSortPro) {
      return {
        ...built,
        tubes: [...built.tubes, []],
      };
    }
    return built;
  });

  const [hasStarted, setHasStarted] = useState(false);
  const [tubes, setTubes] = useState<number[][]>(() =>
    initialStage.tubes.map((t) => [...t])
  );
  const [history, setHistory] = useState<number[][][]>([]);
  const [selectedTube, setSelectedTube] = useState<number | null>(null);
  const [activePour, setActivePour] = useState<ActivePourState | null>(null);
  const [pouredFeedback, setPouredFeedback] = useState<{ idx: number; color: string } | null>(null);
  const boardCardRef = useRef<ComponentRef<typeof View>>(null);
  const tubeRefs = useRef<Record<number, ComponentRef<typeof Pressable> | null>>({});
  const [boardSize, setBoardSize] = useState<{ w: number; h: number }>({ w: 320, h: 320 });
  const [movesUsed, setMovesUsed] = useState(0);
  const [extraMoves, setExtraMoves] = useState(0);
  const [failedReason, setFailedReason] = useState<string | null>(null);
  const [isCleared, setIsCleared] = useState(false);
  const [earnedCoinsCount, setEarnedCoinsCount] = useState(0);
  const [rewardText, setRewardText] = useState('STAGE CLEARED!');
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const [rearrangingMsg, setRearrangingMsg] = useState(false);
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current.clear();
  }, []);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      timersRef.current.delete(id);
      fn();
    }, ms);
    timersRef.current.add(id);
    return id;
  }, []);

  useEffect(() => {
    return () => clearAllTimers();
  }, [clearAllTimers]);

  usePreventSystemBack(hasStarted && !isCleared && !failedReason);

  const boardOuterW = Math.min(boardSize.w > 0 ? boardSize.w : width - 28, 680);
  // Account for boardCard horizontal border (4px) + paddingHorizontal (20px) + 4px safety margin
  const innerBoardW = Math.max(200, boardOuterW - 28);
  const maxPerRow = tubes.length <= 8 ? 4 : tubes.length <= 10 ? 5 : 6;
  const tubeGap = maxPerRow >= 6 ? 8 : maxPerRow === 5 ? 10 : 14;
  const maxTubeW = maxPerRow >= 6 ? 48 : maxPerRow === 5 ? 58 : 70;
  const minTubeW = maxPerRow >= 6 ? 28 : maxPerRow === 5 ? 34 : 40;
  // Each WaterTube's lip is (tubeW + 6) wide, so subtract 6 from the per-slot width
  const fittedTubeW = Math.floor((innerBoardW - (maxPerRow - 1) * tubeGap) / maxPerRow) - 6;
  const tubeW = Math.max(minTubeW, Math.min(maxTubeW, fittedTubeW));
  const rowCount = Math.ceil(tubes.length / maxPerRow);
  const maxLayerH = maxPerRow >= 6 ? 28 : maxPerRow === 5 ? 32 : 38;
  const layerH = Math.max(18, Math.min(maxLayerH, Math.floor((height - 395) / (rowCount * 4.9))));
  const tubeH = layerH * TUBE_CAPACITY + 10;

  const totalMovesBudget = initialStage.cfg.moveLimit + extraMoves;
  const movesLeft = Math.max(0, totalMovesBudget - movesUsed);
  const solvedTubeCount = tubes.filter((t) => isTubeSolved(t)).length;

  const performReset = useCallback(() => {
    clearAllTimers();
    playSoundEffect('tap', soundEnabled);
    setActivePour(null);
    setRearrangingMsg(false);
    setTubes(initialStage.tubes.map((t) => [...t]));
    setHistory([]);
    setSelectedTube(null);
    setPouredFeedback(null);
    setMovesUsed(0);
    setExtraMoves(0);
    setFailedReason(null);
  }, [clearAllTimers, soundEnabled, initialStage]);

  const handleResetPress = () => {
    if (isCleared) return;
    if (movesUsed > 0 && !failedReason) {
      Alert.alert('Reset Stage?', 'Restart Color Water Sort from the beginning?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Reset', style: 'destructive', onPress: performReset },
      ]);
      return;
    }
    performReset();
  };

  const triggerShakeAndRearrange = useCallback(() => {
    setSelectedTube(null);
    setShakeKey((k) => k + 1);
    setRearrangingMsg(true);
    if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    playSoundEffect('snap', soundEnabled);
    scheduleTimer(() => {
      setTubes((prev) => rearrangeUnsolvedTubes(prev));
      playSoundEffect('tap', soundEnabled);
    }, 920);
    scheduleTimer(() => {
      setRearrangingMsg(false);
    }, 2400);
  }, [hapticsEnabled, scheduleTimer, soundEnabled]);

  const executePour = useCallback(
    (fromIdx: number, toIdx: number) => {
      if (activePour) return;
      const nextTubes = tubes.map((t) => [...t]);
      const waterColorId = nextTubes[fromIdx].pop();
      if (waterColorId === undefined) return;
      nextTubes[toIdx].push(waterColorId);

      while (
        nextTubes[fromIdx].length > 0 &&
        nextTubes[toIdx].length < TUBE_CAPACITY &&
        nextTubes[fromIdx][nextTubes[fromIdx].length - 1] === waterColorId
      ) {
        const extraLayer = nextTubes[fromIdx].pop();
        if (extraLayer !== undefined) nextTubes[toIdx].push(extraLayer);
      }

      const pal = WATER_PALETTE[waterColorId] ?? WATER_PALETTE[0];
      const pourCount = tubes[fromIdx].length - nextTubes[fromIdx].length;

      const startPourWithPositions = (
        fromPos: { x: number; y: number; w: number; h: number },
        toPos: { x: number; y: number; w: number; h: number }
      ) => {
        const pourRight = toPos.x >= fromPos.x;
        const tiltDeg = pourRight ? 52 : -52;
        const theta = (tiltDeg * Math.PI) / 180;

        // Exact local offset of the pouring corner lip relative to the tube's rotation center
        const localCornerX = pourRight ? tubeW / 2 : -tubeW / 2;
        const localCornerY = -(tubeH / 2 + 2);
        const rotCornerX = localCornerX * Math.cos(theta) - localCornerY * Math.sin(theta);
        const rotCornerY = localCornerX * Math.sin(theta) + localCornerY * Math.cos(theta);

        const fromCenterX = fromPos.x + fromPos.w / 2;
        const fromCenterY = fromPos.y + 14 + (5 + tubeH) / 2;
        const tx = toPos.x + toPos.w / 2;
        const toTopY = toPos.y + 14;

        // Position the tilted source tube cleanly beside & above the receiving glass mouth
        const desiredCornerX = tx + (pourRight ? -10 : 10);
        const desiredCornerY = Math.max(8, toTopY - 18);
        const dx = desiredCornerX - (fromCenterX + rotCornerX);
        const dy = desiredCornerY - (fromCenterY + rotCornerY);

        const sx = desiredCornerX;
        const sy = desiredCornerY;
        const targetWaterSurfaceY =
          toTopY + 6 + Math.max(10, (TUBE_CAPACITY - nextTubes[toIdx].length) * layerH);

        setSelectedTube(null);
        // Phase 1 (0 -> 200ms): Move & tilt tube so its corner lip aligns over the target glass
        setActivePour({
          fromIdx,
          toIdx,
          dx,
          dy,
          tiltDeg,
          color: pal.fill,
          colorTop: pal.top,
          pourCount,
          sx,
          sy,
          tx,
          ty: targetWaterSurfaceY,
          streamActive: false,
        });

        // Phase 2 (200ms -> 560ms): Pause & pour liquid stream from the exact corner into the glass
        scheduleTimer(() => {
          setActivePour((curr) => (curr ? { ...curr, streamActive: true } : null));
          setPouredFeedback({ idx: toIdx, color: pal.fill });
          if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          playSoundEffect('pour', soundEnabled);
        }, 200);

        // Phase 3 (560ms): Commit water levels and glide source tube back
        scheduleTimer(() => {
          const nextMoves = movesUsed + 1;
          setActivePour(null);
          setHistory((prev) => [...prev, tubes.map((t) => [...t])]);
          setTubes(nextTubes);
          setMovesUsed(nextMoves);

          scheduleTimer(() => {
            setPouredFeedback((curr) => (curr?.idx === toIdx ? null : curr));
          }, 220);

          if (isBoardSolved(nextTubes)) {
            setIsCleared(true);
            const isFirstClear = !getLevelStats(level, 'math').completedStages[stageId];
            setEarnedCoinsCount(isFirstClear ? 25 : 5);
            setRewardText('STAGE CLEARED!');
            if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            playSoundEffect('clear', soundEnabled);
            return;
          }

          if (isTubeSolved(nextTubes[toIdx])) {
            if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            playSoundEffect('blast', soundEnabled);
          } else {
            if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            playSoundEffect('snap', soundEnabled);
          }

          if (nextMoves >= totalMovesBudget) {
            if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            playSoundEffect('error', soundEnabled);
            setFailedReason('OUT OF MOVES!');
            return;
          }

          if (!hasAnyValidMove(nextTubes) || !isColorSortSolvable(nextTubes)) {
            triggerShakeAndRearrange();
          }
        }, 560);
      };

      const bNode = boardCardRef.current;
      const fNode = tubeRefs.current[fromIdx];
      const tNode = tubeRefs.current[toIdx];
      if (bNode && fNode && tNode) {
        bNode.measureInWindow((bx, by) => {
          fNode.measureInWindow((fx, fy, fw, fh) => {
            tNode.measureInWindow((txWin, tyWin, tw, th) => {
              startPourWithPositions(
                { x: fx - bx, y: fy - by, w: fw, h: fh },
                { x: txWin - bx, y: tyWin - by, w: tw, h: th }
              );
            });
          });
        });
      } else {
        startPourWithPositions(
          { x: 40, y: 60, w: tubeW, h: tubeH + 20 },
          { x: 180, y: 60, w: tubeW, h: tubeH + 20 }
        );
      }
    },
    [
      activePour,
      tubes,
      tubeW,
      tubeH,
      layerH,
      movesUsed,
      totalMovesBudget,
      getLevelStats,
      level,
      stageId,
      hapticsEnabled,
      soundEnabled,
      scheduleTimer,
      triggerShakeAndRearrange,
    ]
  );

  const handleTubePress = (idx: number) => {
    if (isCleared || failedReason || activePour || isTubeSolved(tubes[idx])) return;

    if (selectedTube === null) {
      if (tubes[idx].length === 0) return;
      if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setSelectedTube(idx);
      return;
    }

    if (selectedTube === idx) {
      setSelectedTube(null);
      return;
    }

    if (canPourWater(tubes[selectedTube], tubes[idx])) {
      executePour(selectedTube, idx);
    } else if (tubes[idx].length > 0 && tubes[idx].length < TUBE_CAPACITY) {
      if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setSelectedTube(idx);
    } else {
      if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      playSoundEffect('error', soundEnabled);
      setSelectedTube(null);
    }
  };

  const handleUndo = () => {
    if (isCleared || failedReason || history.length === 0) return;
    if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    playSoundEffect('tap', soundEnabled);
    const prevTubes = history[history.length - 1];
    setTubes(prevTubes);
    setHistory((prev) => prev.slice(0, -1));
    setSelectedTube(null);
  };

  const handleHint = () => {
    if (isCleared || failedReason || hintsRemaining <= 0 || activePour) return;
    const bestMove = findFirstSolvingMove(tubes);
    if (!bestMove) {
      triggerShakeAndRearrange();
      return;
    }
    if (!consumeHint()) return;
    executePour(bestMove[0], bestMove[1]);
  };

  const tubeRows = useMemo(() => {
    const rows: { tube: number[]; idx: number }[][] = [];
    for (let i = 0; i < tubes.length; i += maxPerRow) {
      rows.push(
        tubes.slice(i, i + maxPerRow).map((t, offset) => ({ tube: t, idx: i + offset }))
      );
    }
    return rows;
  }, [tubes, maxPerRow]);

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
          <Text style={styles.title}>COLOR SORT</Text>
          <Text style={styles.subTitle}>
            LEVEL {level} • STAGE {stageId}
          </Text>
        </View>
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => setSoundModalOpen(true)}
            style={styles.resetIconBtn}
            accessibilityLabel="Sound and game settings"
          >
            <Ionicons
              name="options-outline"
              size={20}
              color={_themeColors.textPrimary}
            />
          </Pressable>
          <Pressable onPress={handleResetPress} style={styles.resetIconBtn} accessibilityLabel="Reset stage">
            <Ionicons name="refresh" size={20} color={_themeColors.textPrimary} />
          </Pressable>
        </View>
      </View>

      <GameStatsBar
        items={[
          {
            label: 'SORTED',
            value: `${solvedTubeCount} / ${initialStage.cfg.colorCount}`,
            tone: solvedTubeCount > 0 ? 'success' : 'default',
          },
          {
            label: 'MOVES',
            value: `${movesLeft} / ${totalMovesBudget}`,
            tone: movesLeft <= 4 ? 'urgent' : 'default',
          },
          {
            label: 'COLORS',
            value: `${initialStage.cfg.colorCount}`,
            tone: 'default',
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
            <Text style={styles.diffPillText}>{initialStage.cfg.label}</Text>
          </View>
          <Text style={styles.helperText}>
            Tap a tube to pour colored water into matching or empty tubes!
          </Text>
        </View>

        <View
          ref={boardCardRef}
          onLayout={(e) => {
            const { width: bw, height: bh } = e.nativeEvent.layout;
            setBoardSize({ w: bw, h: bh });
          }}
          style={[
            styles.boardCard,
            activeThemeId !== 'classic' && { borderColor: gameTheme.cardBorder },
          ]}
        >
          {/* Animated Curved 3D Glossy SVG Liquid Pour Stream Overlay */}
          {activePour && activePour.streamActive && (
            <Svg
              width={boardSize.w}
              height={boardSize.h}
              style={[StyleSheet.absoluteFill, { zIndex: 30 }]}
              pointerEvents="none"
            >
              {/* Main liquid jet */}
              <Path
                d={`M ${activePour.sx} ${activePour.sy} C ${activePour.tx} ${activePour.sy + 4}, ${activePour.tx} ${(activePour.sy + activePour.ty) * 0.5}, ${activePour.tx} ${activePour.ty}`}
                stroke={activePour.color}
                strokeWidth={7.5}
                strokeLinecap="round"
                fill="none"
              />
              {/* Glossy inner stream highlight */}
              <Path
                d={`M ${activePour.sx} ${activePour.sy} C ${activePour.tx} ${activePour.sy + 4}, ${activePour.tx} ${(activePour.sy + activePour.ty) * 0.5}, ${activePour.tx} ${activePour.ty}`}
                stroke={activePour.colorTop}
                strokeWidth={2.6}
                strokeLinecap="round"
                fill="none"
                opacity={0.85}
              />
              {/* Splash ring & droplets at receiving water surface */}
              <Circle cx={activePour.tx} cy={activePour.ty} r={8} fill={activePour.color} opacity={0.55} />
              <Circle cx={activePour.tx} cy={activePour.ty} r={5} fill={activePour.colorTop} opacity={0.95} />
              <Circle cx={activePour.tx - 9} cy={activePour.ty - 7} r={2.6} fill={activePour.colorTop} opacity={0.8} />
              <Circle cx={activePour.tx + 9} cy={activePour.ty - 6} r={2.4} fill={activePour.colorTop} opacity={0.8} />
            </Svg>
          )}

          <View style={styles.tubesRowsCol}>
            {tubeRows.map((row, rIdx) => (
              <View key={rIdx} style={[styles.tubesRow, { gap: tubeGap }]}>
                {row.map(({ tube, idx }) => (
                  <WaterTube
                    key={idx}
                    tube={tube}
                    tubeW={tubeW}
                    tubeH={tubeH}
                    layerH={layerH}
                    isSelected={selectedTube === idx}
                    pourAnim={activePour?.fromIdx === idx ? activePour : null}
                    incomingFill={
                      activePour?.streamActive && activePour.toIdx === idx
                        ? {
                            color: activePour.color,
                            colorTop: activePour.colorTop,
                            count: activePour.pourCount,
                          }
                        : null
                    }
                    justPouredColor={pouredFeedback?.idx === idx ? pouredFeedback.color : null}
                    solved={isTubeSolved(tube)}
                    accentRed={_themeColors.accentRed}
                    unlockedTile={_themeColors.unlockedTile}
                    unlockedBorder={_themeColors.unlockedBorder}
                    cardBg={_themeColors.cardBackground}
                    tubeSkin={tubeSkin}
                    capSkin={capSkin}
                    shakeKey={shakeKey}
                    setTubeRef={(el) => {
                      tubeRefs.current[idx] = el;
                    }}
                    onPress={() => handleTubePress(idx)}
                  />
                ))}
              </View>
            ))}
          </View>

          {rearrangingMsg && (
            <View style={styles.rearrangeToast}>
              <Ionicons name="shuffle" size={15} color="#FFFFFF" />
              <Text style={styles.rearrangeToastText}>
                No moves left — Shaking &amp; rearranging tubes!
              </Text>
            </View>
          )}

          <ClearStamp
            visible={isCleared}
            coinsEarned={earnedCoinsCount}
            rewardText={rewardText}
            level={level}
            stageId={stageId}
            onClaim={() => {
              const res = completeStage(level, stageId, 'math');
              if (res.earnedCoins > 0) playSoundEffect('coin', soundEnabled);
              setIsCleared(false);
              if (stageId < STAGES_PER_LEVEL) {
                navigation.replace('StageSelect', {
                  mode: 'math',
                  level,
                  autoAdvance: { fromStage: stageId, nextLevel: level, nextStage: stageId + 1 },
                });
              } else if (level < TOTAL_LEVELS) {
                navigation.replace('StageSelect', {
                  mode: 'math',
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
        </View>

        <View style={styles.bottomDock}>
          <Pressable
            onPress={handleUndo}
            disabled={history.length === 0 || isCleared}
            style={({ pressed }) => [
              styles.undoBtn,
              history.length === 0 && { opacity: 0.45 },
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="arrow-undo" size={18} color={_themeColors.textPrimary} />
            <Text style={styles.undoBtnText}>UNDO ({history.length})</Text>
          </Pressable>

          <HintButton onPress={handleHint} hintsRemaining={hintsRemaining} />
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
        modeName="Color Sort"
        level={level}
        stageId={stageId}
        roundsLabel={`${initialStage.cfg.colorCount} Colors`}
        movesLabel={`${totalMovesBudget} Moves`}
        rewardCoins={25}
        onStart={() => setHasStarted(true)}
        onBack={() => navigation.goBack()}
      />

      <ChallengeFailedModal
        visible={Boolean(failedReason)}
        reason={failedReason ?? 'OUT OF MOVES!'}
        resourceType="moves"
        resourceLeft={movesLeft}
        maxResource={totalMovesBudget}
        adRewardLabel="WATCH AD FOR +8 MOVES"
        onRetry={performReset}
        onWatchAdHeart={() => {
          setFailedReason(null);
          setExtraMoves((prev) => prev + 8);
        }}
        onExit={() => {
          setFailedReason(null);
          navigation.goBack();
        }}
      />

      <Modal
        visible={soundModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSoundModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>GAME SETTINGS</Text>
              <Pressable onPress={() => setSoundModalOpen(false)} hitSlop={10}>
                <Ionicons name="close" size={24} color={_themeColors.textPrimary} />
              </Pressable>
            </View>

            <View style={styles.settingRow}>
              <View style={styles.settingLabelWrap}>
                <Ionicons name="volume-high" size={20} color={_themeColors.accentRed} />
                <Text style={styles.settingLabel}>Sound Effects (Water Pour)</Text>
              </View>
              <Switch value={soundEnabled} onValueChange={toggleSound} />
            </View>

            <View style={styles.settingRow}>
              <View style={styles.settingLabelWrap}>
                <Ionicons name="musical-notes" size={20} color={_themeColors.accentRed} />
                <Text style={styles.settingLabel}>Background Music</Text>
              </View>
              <Switch value={musicEnabled} onValueChange={toggleMusic} />
            </View>

            <View style={styles.settingRow}>
              <View style={styles.settingLabelWrap}>
                <Ionicons name="phone-portrait-outline" size={20} color={_themeColors.accentRed} />
                <Text style={styles.settingLabel}>Vibration / Haptics</Text>
              </View>
              <Switch value={hapticsEnabled} onValueChange={toggleHaptics} />
            </View>

            <View style={styles.settingRow}>
              <View style={styles.settingLabelWrap}>
                <Ionicons name="moon" size={20} color={_themeColors.accentRed} />
                <Text style={styles.settingLabel}>Dark Mode</Text>
              </View>
              <Switch value={darkModeEnabled} onValueChange={toggleDarkMode} />
            </View>

            <Pressable style={styles.modalDoneBtn} onPress={() => setSoundModalOpen(false)}>
              <Text style={styles.modalDoneText}>DONE</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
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
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    titleBlock: { alignItems: 'center', flex: 1 },
    title: { fontSize: 17, fontWeight: '900', color: COLORS.textPrimary, letterSpacing: 1.2 },
    subTitle: { fontSize: 11, fontWeight: '800', color: COLORS.textSecondary, marginTop: 1 },
    scrollBody: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 14,
      paddingTop: 6,
      paddingBottom: 8,
      gap: 6,
    },
    topMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      flexWrap: 'wrap',
      gap: 8,
    },
    diffPill: {
      backgroundColor: '#1E3A5F',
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
    helperText: {
      fontSize: 12,
      fontWeight: '700',
      color: COLORS.textSecondary,
      textAlign: 'center',
    },
    boardCard: {
      width: '100%',
      flex: 1,
      backgroundColor: COLORS.cardBackground,
      borderWidth: 2,
      borderColor: COLORS.unlockedBorder,
      borderRadius: 18,
      paddingVertical: 14,
      paddingHorizontal: 10,
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
    },
    tubesRowsCol: {
      width: '100%',
      alignItems: 'center',
      paddingTop: 14,
      gap: 24,
    },
    tubesRow: {
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'flex-end',
      gap: 14,
    },
    bottomDock: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 6,
    },
    undoBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: COLORS.cardBackground,
      borderWidth: 1.5,
      borderColor: COLORS.unlockedBorder,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 12,
    },
    undoBtnText: {
      fontSize: 12.5,
      fontWeight: '900',
      color: COLORS.textPrimary,
    },
    pressed: {
      opacity: 0.78,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.55)',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 20,
    },
    modalCard: {
      width: '100%',
      maxWidth: 360,
      backgroundColor: COLORS.cardBackground,
      borderRadius: 18,
      borderWidth: 2,
      borderColor: COLORS.unlockedBorder,
      padding: 18,
      gap: 14,
    },
    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    modalTitle: {
      fontSize: 16,
      fontWeight: '900',
      color: COLORS.textPrimary,
      letterSpacing: 0.8,
    },
    settingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 6,
    },
    settingLabelWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      flex: 1,
    },
    settingLabel: {
      fontSize: 14,
      fontWeight: '700',
      color: COLORS.textPrimary,
    },
    modalDoneBtn: {
      backgroundColor: COLORS.accentRed,
      borderRadius: 12,
      paddingVertical: 11,
      alignItems: 'center',
      marginTop: 4,
    },
    modalDoneText: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '900',
      letterSpacing: 0.8,
    },
    noMovesOverlay: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      backgroundColor: 'rgba(0,0,0,0.48)',
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 18,
      zIndex: 25,
    },
    noMovesCard: {
      width: '100%',
      maxWidth: 300,
      backgroundColor: COLORS.cardBackground,
      borderRadius: 16,
      borderWidth: 2,
      borderColor: COLORS.unlockedBorder,
      padding: 16,
      alignItems: 'center',
      gap: 8,
    },
    noMovesTitle: {
      fontSize: 15,
      fontWeight: '900',
      color: COLORS.textPrimary,
      letterSpacing: 0.6,
    },
    noMovesSub: {
      fontSize: 12,
      fontWeight: '600',
      color: COLORS.textSecondary,
      textAlign: 'center',
    },
    noMovesActions: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 6,
    },
    noMovesUndoBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: COLORS.accentRed,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 10,
    },
    noMovesResetBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: COLORS.background,
      borderWidth: 1.5,
      borderColor: COLORS.unlockedBorder,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 10,
    },
    noMovesBtnText: {
      fontSize: 12,
      fontWeight: '900',
      color: '#FFFFFF',
    },
    rearrangeToast: {
      position: 'absolute',
      top: 12,
      alignSelf: 'center',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: '#1E3A5F',
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: 20,
      zIndex: 35,
    },
    rearrangeToastText: {
      color: '#FFFFFF',
      fontSize: 12,
      fontWeight: '800',
    },
  });
