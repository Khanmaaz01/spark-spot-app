import React, { ComponentRef, useCallback, useMemo, useRef, useState } from 'react';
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
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Line, Path, Polygon, Rect } from 'react-native-svg';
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

type Props = NativeStackScreenProps<RootStackParamList, 'JigsawPuzzle'>;

const ROUNDS_PER_STAGE = 5;
const MAX_TRIES = 3;
const TRAY_VISIBLE_COUNT = 3;

type EdgeType = -1 | 0 | 1; // -1 = socket, 0 = flat border, 1 = tab

interface JigsawPiece {
  id: number;
  row: number;
  col: number;
  top: EdgeType;
  right: EdgeType;
  bottom: EdgeType;
  left: EdgeType;
}

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function getRoundGridConfig(level: number, stageId: number, roundIndex: number) {
  const progression = (level - 1) * STAGES_PER_LEVEL + (stageId - 1);

  let schedule: { label: string; rows: number; cols: number; color: string }[];
  if (progression === 0) {
    // Stage 1: warm-up 2x2 in Round 1 only, then ramp up every round
    schedule = [
      { label: 'EASY', rows: 2, cols: 2, color: '#2E7D32' },
      { label: 'MEDIUM', rows: 2, cols: 3, color: '#2E7D32' },
      { label: 'HARD', rows: 3, cols: 3, color: '#D48806' },
      { label: 'HARD', rows: 3, cols: 3, color: '#D48806' },
      { label: 'EXPERT', rows: 3, cols: 4, color: '#D93829' },
    ];
  } else if (progression <= 3) {
    // Level 1 Stages 2-4: 6 to 16 pieces
    schedule = [
      { label: 'MEDIUM', rows: 2, cols: 3, color: '#2E7D32' },
      { label: 'HARD', rows: 3, cols: 3, color: '#D48806' },
      { label: 'HARD', rows: 3, cols: 3, color: '#D48806' },
      { label: 'EXPERT', rows: 3, cols: 4, color: '#D93829' },
      { label: 'MASTER', rows: 4, cols: 4, color: '#6A1B4D' },
    ];
  } else if (progression <= 11) {
    // Level 1 Stages 5-12: 9 to 16 pieces
    schedule = [
      { label: 'HARD', rows: 3, cols: 3, color: '#D48806' },
      { label: 'EXPERT', rows: 3, cols: 4, color: '#D93829' },
      { label: 'EXPERT', rows: 3, cols: 4, color: '#D93829' },
      { label: 'MASTER', rows: 4, cols: 4, color: '#6A1B4D' },
      { label: 'MASTER', rows: 4, cols: 4, color: '#6A1B4D' },
    ];
  } else if (progression <= 39) {
    // Level 1 Stages 13-20 & Level 2: 12 to 20 pieces
    schedule = [
      { label: 'EXPERT', rows: 3, cols: 4, color: '#D93829' },
      { label: 'EXPERT', rows: 3, cols: 4, color: '#D93829' },
      { label: 'MASTER', rows: 4, cols: 4, color: '#6A1B4D' },
      { label: 'MASTER', rows: 4, cols: 4, color: '#6A1B4D' },
      { label: 'LEGEND', rows: 4, cols: 5, color: '#4A148C' },
    ];
  } else {
    // Level 3+: varied 15 to 25 pieces so every stage feels fresh
    const variant = progression % 3;
    if (variant === 0) {
      schedule = [
        { label: 'HARD', rows: 3, cols: 5, color: '#D48806' },
        { label: 'MASTER', rows: 4, cols: 4, color: '#6A1B4D' },
        { label: 'LEGEND', rows: 4, cols: 5, color: '#4A148C' },
        { label: 'LEGEND', rows: 5, cols: 4, color: '#4A148C' },
        { label: 'LEGEND', rows: 5, cols: 5, color: '#4A148C' },
      ];
    } else if (variant === 1) {
      schedule = [
        { label: 'MASTER', rows: 4, cols: 4, color: '#6A1B4D' },
        { label: 'LEGEND', rows: 4, cols: 5, color: '#4A148C' },
        { label: 'LEGEND', rows: 5, cols: 4, color: '#4A148C' },
        { label: 'LEGEND', rows: 5, cols: 5, color: '#4A148C' },
        { label: 'LEGEND', rows: 4, cols: 6, color: '#4A148C' },
      ];
    } else {
      schedule = [
        { label: 'EXPERT', rows: 3, cols: 5, color: '#D93829' },
        { label: 'LEGEND', rows: 5, cols: 4, color: '#4A148C' },
        { label: 'MASTER', rows: 4, cols: 4, color: '#6A1B4D' },
        { label: 'LEGEND', rows: 4, cols: 5, color: '#4A148C' },
        { label: 'LEGEND', rows: 5, cols: 5, color: '#4A148C' },
      ];
    }
  }

  return schedule[Math.min(schedule.length - 1, Math.max(0, roundIndex))];
}

function buildJigsawPath(
  top: EdgeType,
  right: EdgeType,
  bottom: EdgeType,
  left: EdgeType,
  size: number,
  pad: number
): string {
  const x0 = pad;
  const y0 = pad;
  const x1 = pad + size;
  const y1 = pad + size;
  const t = size * 0.24;
  const n = size * 0.14;
  const c = size * 0.5;

  const parts: string[] = [`M ${x0} ${y0}`];

  if (top === 0) {
    parts.push(`L ${x1} ${y0}`);
  } else {
    const dir = -top;
    parts.push(
      `L ${x0 + c - n} ${y0}`,
      `C ${x0 + c - n * 1.3} ${y0 + dir * t * 0.45}, ${x0 + c - n * 1.4} ${y0 + dir * t}, ${x0 + c} ${y0 + dir * t}`,
      `C ${x0 + c + n * 1.4} ${y0 + dir * t}, ${x0 + c + n * 1.3} ${y0 + dir * t * 0.45}, ${x0 + c + n} ${y0}`,
      `L ${x1} ${y0}`
    );
  }

  if (right === 0) {
    parts.push(`L ${x1} ${y1}`);
  } else {
    const dir = right;
    parts.push(
      `L ${x1} ${y0 + c - n}`,
      `C ${x1 + dir * t * 0.45} ${y0 + c - n * 1.3}, ${x1 + dir * t} ${y0 + c - n * 1.4}, ${x1 + dir * t} ${y0 + c}`,
      `C ${x1 + dir * t} ${y0 + c + n * 1.4}, ${x1 + dir * t * 0.45} ${y0 + c + n * 1.3}, ${x1} ${y0 + c + n}`,
      `L ${x1} ${y1}`
    );
  }

  if (bottom === 0) {
    parts.push(`L ${x0} ${y1}`);
  } else {
    const dir = bottom;
    parts.push(
      `L ${x0 + c + n} ${y1}`,
      `C ${x0 + c + n * 1.3} ${y1 + dir * t * 0.45}, ${x0 + c + n * 1.4} ${y1 + dir * t}, ${x0 + c} ${y1 + dir * t}`,
      `C ${x0 + c - n * 1.4} ${y1 + dir * t}, ${x0 + c - n * 1.3} ${y1 + dir * t * 0.45}, ${x0 + c - n} ${y1}`,
      `L ${x0} ${y1}`
    );
  }

  if (left === 0) {
    parts.push(`L ${x0} ${y0}`);
  } else {
    const dir = -left;
    parts.push(
      `L ${x0} ${y0 + c + n}`,
      `C ${x0 + dir * t * 0.45} ${y0 + c + n * 1.3}, ${x0 + dir * t} ${y0 + c + n * 1.4}, ${x0 + dir * t} ${y0 + c}`,
      `C ${x0 + dir * t} ${y0 + c - n * 1.4}, ${x0 + dir * t * 0.45} ${y0 + c - n * 1.3}, ${x0} ${y0 + c - n}`,
      `L ${x0} ${y0}`
    );
  }

  parts.push('Z');
  return parts.join(' ');
}

const SCENE_NAMES = [
  'Campfire Night',
  'Mountain Sunrise',
  'Space Rocket',
  'Ocean Lighthouse',
  'Royal Castle',
  'Crystal Prism',
  'Desert Pyramids',
  'Hot Air Balloons',
  'Underwater Reef',
  'Autumn Forest',
  'Snowy Peak',
  'Sakura Blossom',
  'Cyber City',
  'Rainbow Valley',
  'Golden Temple',
];

const TOTAL_UNIQUE_SCENES = 1502; // 15 curated + 1487 (prime) procedural scenes

const PROC_ADJECTIVES = [
  'Amber', 'Azure', 'Cobalt', 'Crimson', 'Emerald', 'Golden', 'Jade', 'Mystic',
  'Pastel', 'Ruby', 'Saffron', 'Silver', 'Solar', 'Twilight', 'Velvet', 'Violet',
];

const PROC_THEMES = [
  'Alpine Peaks',
  'Ocean Voyage',
  'Sky Balloons',
  'Metro Skyline',
  'Timber Woods',
  'Dune Pyramids',
  'Cosmic Orbit',
  'Lotus Temple',
];

const PROC_PALETTES = [
  { sky: '#0F172A', skyBand: '#1E293B', sun: '#FDE047', ground: '#1E3A5F', accent1: '#38BDF8', accent2: '#F472B6' },
  { sky: '#7C2D12', skyBand: '#EA580C', sun: '#FEF08A', ground: '#451A03', accent1: '#F59E0B', accent2: '#FB7185' },
  { sky: '#0284C7', skyBand: '#7DD3FC', sun: '#FACC15', ground: '#15803D', accent1: '#22C55E', accent2: '#EF4444' },
  { sky: '#312E81', skyBand: '#6D28D9', sun: '#F9A8D4', ground: '#1E1B4B', accent1: '#22D3EE', accent2: '#A855F7' },
  { sky: '#FEF3C7', skyBand: '#FDE68A', sun: '#F97316', ground: '#92400E', accent1: '#D97706', accent2: '#059669' },
  { sky: '#FCE7F3', skyBand: '#FBCFE8', sun: '#FB7185', ground: '#166534', accent1: '#EC4899', accent2: '#38BDF8' },
  { sky: '#064E3B', skyBand: '#047857', sun: '#A7F3D0', ground: '#022C22', accent1: '#34D399', accent2: '#FBBF24' },
  { sky: '#1E3A5F', skyBand: '#3B82F6', sun: '#FFFFFF', ground: '#334155', accent1: '#60A5FA', accent2: '#F43F5E' },
];

function getSceneTitle(sceneId: number): string {
  if (sceneId >= 0 && sceneId < SCENE_NAMES.length) {
    return SCENE_NAMES[sceneId];
  }
  const adjIdx = Math.floor(sceneId / PROC_THEMES.length) % PROC_ADJECTIVES.length;
  const themeIdx = sceneId % PROC_THEMES.length;
  const num = Math.floor(sceneId / (PROC_ADJECTIVES.length * PROC_THEMES.length)) + 1;
  return num > 1
    ? `${PROC_ADJECTIVES[adjIdx]} ${PROC_THEMES[themeIdx]} #${num}`
    : `${PROC_ADJECTIVES[adjIdx]} ${PROC_THEMES[themeIdx]}`;
}

/**
 * Renders a full-picture vector scene inside (w x h) so each jigsaw piece clips its own artwork slice.
 */
const SceneArtwork: React.FC<{ sceneId: number; w: number; h: number }> = ({ sceneId, w, h }) => {
  if (sceneId >= SCENE_NAMES.length) {
    const rng = createRng((sceneId * 2654435761 + 911) >>> 0);
    const pal = PROC_PALETTES[Math.floor(rng() * PROC_PALETTES.length)];
    const themeKind = sceneId % 8;
    const sunX = w * (0.18 + rng() * 0.64);
    const sunY = h * (0.15 + rng() * 0.24);
    const sunR = Math.min(w, h) * (0.08 + rng() * 0.06);
    const horizonY = h * (0.66 + rng() * 0.12);
    const star1X = w * (0.1 + rng() * 0.3);
    const star2X = w * (0.55 + rng() * 0.35);

    return (
      <G>
        <Rect x={0} y={0} width={w} height={h} fill={pal.sky} />
        <Rect x={0} y={h * 0.35} width={w} height={horizonY - h * 0.35} fill={pal.skyBand} opacity={0.55} />
        <Circle cx={sunX} cy={sunY} r={sunR} fill={pal.sun} />
        <Circle cx={star1X} cy={h * 0.16} r={Math.max(2, w * 0.015)} fill="#FFFFFF" opacity={0.85} />
        <Circle cx={star2X} cy={h * 0.24} r={Math.max(2, w * 0.015)} fill="#FFFFFF" opacity={0.75} />
        <Rect x={0} y={horizonY} width={w} height={h - horizonY} fill={pal.ground} />

        {themeKind === 0 && (
          <>
            <Polygon points={`0,${horizonY} ${w * (0.22 + rng() * 0.14)},${h * 0.34} ${w * 0.56},${horizonY}`} fill={pal.accent1} />
            <Polygon points={`${w * 0.36},${horizonY} ${w * (0.64 + rng() * 0.14)},${h * 0.28} ${w},${horizonY}`} fill={pal.accent2} />
          </>
        )}
        {themeKind === 1 && (
          <>
            <Polygon points={`${w * 0.26},${horizonY + h * 0.06} ${w * 0.74},${horizonY + h * 0.06} ${w * 0.65},${horizonY + h * 0.16} ${w * 0.35},${horizonY + h * 0.16}`} fill={pal.accent2} />
            <Rect x={w * 0.48} y={h * 0.36} width={w * 0.04} height={horizonY - h * 0.3} fill="#FFFFFF" />
            <Polygon points={`${w * 0.52},${h * 0.38} ${w * (0.72 + rng() * 0.1)},${horizonY} ${w * 0.52},${horizonY}`} fill={pal.accent1} />
          </>
        )}
        {themeKind === 2 && (
          <>
            <Circle cx={w * 0.28} cy={h * 0.4} r={w * 0.12} fill={pal.accent1} />
            <Rect x={w * 0.25} y={h * 0.53} width={w * 0.06} height={h * 0.06} fill="#78350F" />
            <Circle cx={w * 0.68} cy={h * (0.34 + rng() * 0.12)} r={w * 0.14} fill={pal.accent2} />
            <Rect x={w * 0.65} y={h * 0.56} width={w * 0.06} height={h * 0.06} fill="#78350F" />
          </>
        )}
        {themeKind === 3 && (
          <>
            <Rect x={w * 0.1} y={h * 0.44} width={w * 0.18} height={horizonY - h * 0.44} fill={pal.accent1} />
            <Rect x={w * 0.34} y={h * (0.28 + rng() * 0.1)} width={w * 0.22} height={horizonY - h * 0.28} fill={pal.accent2} />
            <Rect x={w * 0.62} y={h * 0.38} width={w * 0.24} height={horizonY - h * 0.38} fill={pal.accent1} />
            <Rect x={w * 0.4} y={h * 0.44} width={w * 0.1} height={h * 0.05} fill={pal.sun} />
          </>
        )}
        {themeKind === 4 && (
          <>
            <Polygon points={`${w * 0.14},${horizonY} ${w * 0.26},${h * 0.42} ${w * 0.38},${horizonY}`} fill={pal.accent1} />
            <Polygon points={`${w * 0.64},${horizonY} ${w * 0.78},${h * 0.38} ${w * 0.92},${horizonY}`} fill={pal.accent1} />
            <Rect x={w * 0.42} y={horizonY - h * 0.16} width={w * 0.2} height={h * 0.16} fill={pal.accent2} />
            <Polygon points={`${w * 0.38},${horizonY - h * 0.16} ${w * 0.66},${horizonY - h * 0.16} ${w * 0.52},${horizonY - h * 0.3}`} fill={pal.sun} />
          </>
        )}
        {themeKind === 5 && (
          <>
            <Polygon points={`${w * 0.1},${horizonY} ${w * 0.34},${h * 0.38} ${w * 0.58},${horizonY}`} fill={pal.accent1} />
            <Polygon points={`${w * 0.46},${horizonY} ${w * 0.72},${h * 0.46} ${w * 0.94},${horizonY}`} fill={pal.accent2} />
          </>
        )}
        {themeKind === 6 && (
          <>
            <Circle cx={w * 0.34} cy={h * 0.5} r={w * 0.14} fill={pal.accent1} />
            <Ellipse cx={w * 0.34} cy={h * 0.5} rx={w * 0.24} ry={h * 0.05} fill="none" stroke={pal.accent2} strokeWidth={3} />
            <Circle cx={w * 0.74} cy={h * 0.58} r={w * 0.08} fill={pal.accent2} />
          </>
        )}
        {themeKind === 7 && (
          <>
            <Rect x={w * 0.24} y={horizonY - h * 0.18} width={w * 0.52} height={h * 0.18} fill={pal.accent1} />
            <Polygon points={`${w * 0.18},${horizonY - h * 0.18} ${w * 0.82},${horizonY - h * 0.18} ${w * 0.5},${horizonY - h * 0.4}`} fill={pal.accent2} />
            <Rect x={w * 0.45} y={horizonY - h * 0.11} width={w * 0.1} height={h * 0.11} fill={pal.sun} />
          </>
        )}
      </G>
    );
  }

  const s = sceneId % SCENE_NAMES.length;
  if (s === 0) {
    // Campfire Night
    return (
      <G>
        <Rect x={0} y={0} width={w} height={h} fill="#1B263B" />
        <Circle cx={w * 0.78} cy={h * 0.22} r={w * 0.1} fill="#F7C948" />
        <Circle cx={w * 0.2} cy={h * 0.18} r={2.5} fill="#FFF" />
        <Circle cx={w * 0.45} cy={h * 0.12} r={2} fill="#FFF" />
        <Circle cx={w * 0.6} cy={h * 0.25} r={2} fill="#FFF" />
        <Polygon points={`0,${h * 0.72} ${w * 0.25},${h * 0.36} ${w * 0.5},${h * 0.72}`} fill="#2D6A4F" />
        <Polygon points={`${w * 0.6},${h * 0.72} ${w * 0.82},${h * 0.4} ${w},${h * 0.72}`} fill="#1B4332" />
        <Rect x={0} y={h * 0.72} width={w} height={h * 0.28} fill="#4A3525" />
        {/* Glowing Matchstick Campfire */}
        <Line x1={w * 0.36} y1={h * 0.84} x2={w * 0.64} y2={h * 0.76} stroke="#C99A5B" strokeWidth={w * 0.04} strokeLinecap="round" />
        <Line x1={w * 0.64} y1={h * 0.84} x2={w * 0.36} y2={h * 0.76} stroke="#A6763C" strokeWidth={w * 0.04} strokeLinecap="round" />
        <Path
          d={`M${w * 0.5} ${h * 0.45} C${w * 0.62} ${h * 0.58} ${w * 0.62} ${h * 0.74} ${w * 0.5} ${h * 0.75} C${w * 0.38} ${h * 0.74} ${w * 0.38} ${h * 0.58} ${w * 0.5} ${h * 0.45} Z`}
          fill="#D93829"
        />
        <Path
          d={`M${w * 0.5} ${h * 0.55} C${w * 0.56} ${h * 0.63} ${w * 0.56} ${h * 0.73} ${w * 0.5} ${h * 0.74} C${w * 0.44} ${h * 0.73} ${w * 0.44} ${h * 0.63} ${w * 0.5} ${h * 0.55} Z`}
          fill="#F7C948"
        />
      </G>
    );
  }
  if (s === 1) {
    // Mountain Sunrise
    return (
      <G>
        <Rect x={0} y={0} width={w} height={h} fill="#8ECAE6" />
        <Circle cx={w * 0.5} cy={h * 0.38} r={w * 0.16} fill="#FFB703" />
        <Polygon points={`0,${h * 0.74} ${w * 0.34},${h * 0.28} ${w * 0.68},${h * 0.74}`} fill="#219EBC" />
        <Polygon points={`${w * 0.38},${h * 0.74} ${w * 0.72},${h * 0.24} ${w},${h * 0.74}`} fill="#023047" />
        <Polygon points={`${w * 0.28},${h * 0.36} ${w * 0.34},${h * 0.28} ${w * 0.4},${h * 0.36}`} fill="#FFFFFF" />
        <Polygon points={`${w * 0.65},${h * 0.34} ${w * 0.72},${h * 0.24} ${w * 0.79},${h * 0.34}`} fill="#FFFFFF" />
        <Rect x={0} y={h * 0.74} width={w} height={h * 0.26} fill="#2E7D32" />
        <Path d={`M${w * 0.45} ${h * 0.74} Q${w * 0.55} ${h * 0.87} ${w * 0.35} ${h}`} stroke="#00B4D8" strokeWidth={w * 0.12} fill="none" />
      </G>
    );
  }
  if (s === 2) {
    // Space Rocket
    return (
      <G>
        <Rect x={0} y={0} width={w} height={h} fill="#1A1423" />
        <Circle cx={w * 0.22} cy={h * 0.24} r={w * 0.12} fill="#7B2CBF" />
        <Ellipse cx={w * 0.22} cy={h * 0.24} rx={w * 0.19} ry={w * 0.05} stroke="#E0AAFF" strokeWidth={2.5} fill="none" />
        <Circle cx={w * 0.82} cy={h * 0.76} r={w * 0.14} fill="#E85D04" />
        <Circle cx={w * 0.75} cy={h * 0.2} r={2.5} fill="#FFF" />
        <Circle cx={w * 0.18} cy={h * 0.72} r={2.5} fill="#FFF" />
        {/* Rocket */}
        <Path d={`M${w * 0.5} ${h * 0.18} C${w * 0.62} ${h * 0.32} ${w * 0.6} ${h * 0.62} ${w * 0.56} ${h * 0.68} L${w * 0.44} ${h * 0.68} C${w * 0.4} ${h * 0.62} ${w * 0.38} ${h * 0.32} ${w * 0.5} ${h * 0.18} Z`} fill="#F8F9FA" />
        <Polygon points={`${w * 0.5},${h * 0.18} ${w * 0.58},${h * 0.32} ${w * 0.42},${h * 0.32}`} fill="#D93829" />
        <Circle cx={w * 0.5} cy={h * 0.45} r={w * 0.06} fill="#00B4D8" />
        <Polygon points={`${w * 0.45},${h * 0.68} ${w * 0.55},${h * 0.68} ${w * 0.5},${h * 0.88}`} fill="#F7C948" />
      </G>
    );
  }
  if (s === 3) {
    // Ocean Lighthouse
    return (
      <G>
        <Rect x={0} y={0} width={w} height={h} fill="#FFE5B4" />
        <Circle cx={w * 0.22} cy={h * 0.22} r={w * 0.11} fill="#F39C12" />
        <Rect x={0} y={h * 0.66} width={w} height={h * 0.34} fill="#0077B6" />
        <Rect x={w * 0.62} y={h * 0.26} width={w * 0.14} height={h * 0.4} fill="#FFFFFF" />
        <Rect x={w * 0.62} y={h * 0.36} width={w * 0.14} height={h * 0.08} fill="#D93829" />
        <Rect x={w * 0.62} y={h * 0.52} width={w * 0.14} height={h * 0.08} fill="#D93829" />
        <Rect x={w * 0.64} y={h * 0.18} width={w * 0.1} height={h * 0.08} fill="#F7C948" />
        <Polygon points={`${w * 0.62},${h * 0.18} ${w * 0.76},${h * 0.18} ${w * 0.69},${h * 0.1}`} fill="#D93829" />
        <Polygon points={`${w * 0.64},${h * 0.22} ${w * 0.15},${h * 0.08} ${w * 0.15},${h * 0.34}`} fill="#F7C948" opacity={0.35} />
        <Polygon points={`${w * 0.18},${h * 0.72} ${w * 0.38},${h * 0.72} ${w * 0.34},${h * 0.8} ${w * 0.22},${h * 0.8}`} fill="#6D4C41" />
        <Polygon points={`${w * 0.28},${h * 0.52} ${w * 0.28},${h * 0.71} ${w * 0.4},${h * 0.71}`} fill="#FFFFFF" />
      </G>
    );
  }
  if (s === 4) {
    // Royal Castle
    return (
      <G>
        <Rect x={0} y={0} width={w} height={h} fill="#CDB4DB" />
        <Circle cx={w * 0.82} cy={h * 0.2} r={w * 0.1} fill="#FFF3B0" />
        <Rect x={0} y={h * 0.74} width={w} height={h * 0.26} fill="#40916C" />
        <Rect x={w * 0.2} y={h * 0.38} width={w * 0.16} height={h * 0.36} fill="#E6CCB2" />
        <Rect x={w * 0.64} y={h * 0.38} width={w * 0.16} height={h * 0.36} fill="#E6CCB2" />
        <Rect x={w * 0.34} y={h * 0.44} width={w * 0.32} height={h * 0.3} fill="#DDB892" />
        <Polygon points={`${w * 0.18},${h * 0.38} ${w * 0.38},${h * 0.38} ${w * 0.28},${h * 0.2}`} fill="#D93829" />
        <Polygon points={`${w * 0.62},${h * 0.38} ${w * 0.82},${h * 0.38} ${w * 0.72},${h * 0.2}`} fill="#D93829" />
        <Polygon points={`${w * 0.4},${h * 0.44} ${w * 0.6},${h * 0.44} ${w * 0.5},${h * 0.26}`} fill="#1E6FD9" />
        <Path d={`M${w * 0.44} ${h * 0.74} L${w * 0.44} ${h * 0.58} A${w * 0.06} ${w * 0.06} 0 0 1 ${w * 0.56} ${h * 0.58} L${w * 0.56} ${h * 0.74} Z`} fill="#5C4033" />
      </G>
    );
  }
  if (s === 5) {
    // Crystal Prism
    return (
      <G>
        <Rect x={0} y={0} width={w} height={h} fill="#2B2D42" />
        <Polygon points={`${w * 0.5},${h * 0.12} ${w * 0.85},${h * 0.82} ${w * 0.15},${h * 0.82}`} fill="#48CAE4" />
        <Polygon points={`${w * 0.5},${h * 0.12} ${w * 0.85},${h * 0.82} ${w * 0.5},${h * 0.82}`} fill="#0077B6" />
        <Line x1={0} y1={h * 0.48} x2={w * 0.34} y2={h * 0.44} stroke="#FFFFFF" strokeWidth={4} />
        <Line x1={w * 0.66} y1={h * 0.42} x2={w} y2={h * 0.3} stroke="#D93829" strokeWidth={4} />
        <Line x1={w * 0.68} y1={h * 0.48} x2={w} y2={h * 0.48} stroke="#F7C948" strokeWidth={4} />
        <Line x1={w * 0.71} y1={h * 0.54} x2={w} y2={h * 0.66} stroke="#2E7D32" strokeWidth={4} />
        <Circle cx={w * 0.22} cy={h * 0.2} r={3} fill="#F7C948" />
      </G>
    );
  }
  if (s === 6) {
    // Desert Pyramids
    return (
      <G>
        <Rect x={0} y={0} width={w} height={h} fill="#F4A261" />
        <Circle cx={w * 0.76} cy={h * 0.24} r={Math.min(w, h) * 0.12} fill="#FFE66D" />
        <Polygon points={`${w * 0.08},${h * 0.74} ${w * 0.38},${h * 0.28} ${w * 0.68},${h * 0.74}`} fill="#E9C46A" />
        <Polygon points={`${w * 0.38},${h * 0.28} ${w * 0.68},${h * 0.74} ${w * 0.44},${h * 0.74}`} fill="#D4A373" />
        <Polygon points={`${w * 0.48},${h * 0.74} ${w * 0.74},${h * 0.38} ${w * 0.96},${h * 0.74}`} fill="#E76F51" />
        <Rect x={0} y={h * 0.74} width={w} height={h * 0.26} fill="#C68B59" />
        <Circle cx={w * 0.2} cy={h * 0.85} r={Math.min(w, h) * 0.08} fill="#2A9D8F" />
        <Line x1={w * 0.18} y1={h * 0.74} x2={w * 0.18} y2={h * 0.56} stroke="#5C4033" strokeWidth={4} />
        <Circle cx={w * 0.18} cy={h * 0.54} r={Math.min(w, h) * 0.08} fill="#2D6A4F" />
      </G>
    );
  }
  if (s === 7) {
    // Hot Air Balloons
    return (
      <G>
        <Rect x={0} y={0} width={w} height={h} fill="#A8DADC" />
        <Circle cx={w * 0.18} cy={h * 0.2} r={Math.min(w, h) * 0.09} fill="#FFFFFF" />
        <Circle cx={w * 0.26} cy={h * 0.22} r={Math.min(w, h) * 0.07} fill="#FFFFFF" />
        <Circle cx={w * 0.78} cy={h * 0.18} r={Math.min(w, h) * 0.08} fill="#FFFFFF" />
        {/* Balloon 1 */}
        <Circle cx={w * 0.36} cy={h * 0.36} r={Math.min(w, h) * 0.16} fill="#E63946" />
        <Path d={`M${w * 0.36} ${h * 0.2} L${w * 0.36} ${h * 0.52}`} stroke="#F7C948" strokeWidth={5} />
        <Rect x={w * 0.32} y={h * 0.56} width={w * 0.08} height={h * 0.07} fill="#6D4C41" />
        {/* Balloon 2 */}
        <Circle cx={w * 0.72} cy={h * 0.44} r={Math.min(w, h) * 0.11} fill="#457B9D" />
        <Rect x={w * 0.69} y={h * 0.58} width={w * 0.06} height={h * 0.05} fill="#6D4C41" />
        <Path d={`M0 ${h * 0.78} Q${w * 0.5} ${h * 0.66} ${w} ${h * 0.78} L${w} ${h} L0 ${h} Z`} fill="#52B788" />
      </G>
    );
  }
  if (s === 8) {
    // Underwater Reef
    return (
      <G>
        <Rect x={0} y={0} width={w} height={h} fill="#0077B6" />
        <Rect x={0} y={h * 0.78} width={w} height={h * 0.22} fill="#E9C46A" />
        <Path d={`M${w * 0.16} ${h * 0.78} L${w * 0.16} ${h * 0.48} M${w * 0.16} ${h * 0.62} L${w * 0.24} ${h * 0.54}`} stroke="#F72585" strokeWidth={5} strokeLinecap="round" />
        <Path d={`M${w * 0.82} ${h * 0.78} L${w * 0.82} ${h * 0.52} M${w * 0.82} ${h * 0.64} L${w * 0.74} ${h * 0.56}`} stroke="#7209B7" strokeWidth={5} strokeLinecap="round" />
        {/* Tropical Fish */}
        <Ellipse cx={w * 0.46} cy={h * 0.4} rx={w * 0.13} ry={h * 0.08} fill="#FFB703" />
        <Polygon points={`${w * 0.33},${h * 0.4} ${w * 0.24},${h * 0.32} ${w * 0.24},${h * 0.48}`} fill="#FB8500" />
        <Circle cx={w * 0.53} cy={h * 0.38} r={2.5} fill="#023047" />
        <Circle cx={w * 0.65} cy={h * 0.26} r={3.5} fill="#CAF0F8" />
        <Circle cx={w * 0.7} cy={h * 0.18} r={2.5} fill="#CAF0F8" />
      </G>
    );
  }
  if (sceneId === 9) {
    // Autumn Forest
    return (
      <G>
        <Rect x={0} y={0} width={w} height={h} fill="#FDE2B8" />
        <Circle cx={w * 0.24} cy={h * 0.22} r={Math.min(w, h) * 0.11} fill="#F77F00" />
        <Rect x={0} y={h * 0.72} width={w} height={h * 0.28} fill="#8D5524" />
        {/* Autumn Trees */}
        <Rect x={w * 0.2} y={h * 0.54} width={w * 0.06} height={h * 0.2} fill="#5C4033" />
        <Circle cx={w * 0.23} cy={h * 0.45} r={Math.min(w, h) * 0.15} fill="#D62828" />
        <Rect x={w * 0.72} y={h * 0.52} width={w * 0.06} height={h * 0.22} fill="#5C4033" />
        <Circle cx={w * 0.75} cy={h * 0.43} r={Math.min(w, h) * 0.16} fill="#F77F00" />
        {/* Cabin */}
        <Rect x={w * 0.42} y={h * 0.55} width={w * 0.2} height={h * 0.18} fill="#A6763C" />
        <Polygon points={`${w * 0.39},${h * 0.55} ${w * 0.65},${h * 0.55} ${w * 0.52},${h * 0.39}`} fill="#6A1B4D" />
        <Rect x={w * 0.49} y={h * 0.63} width={w * 0.06} height={h * 0.1} fill="#3D2616" />
      </G>
    );
  }
  if (sceneId === 10) {
    // Snowy Peak
    return (
      <G>
        <Rect x={0} y={0} width={w} height={h} fill="#1E3A5F" />
        <Circle cx={w * 0.8} cy={h * 0.2} r={w * 0.09} fill="#F8FAFC" />
        <Polygon points={`0,${h * 0.85} ${w * 0.35},${h * 0.28} ${w * 0.72},${h * 0.85}`} fill="#64748B" />
        <Polygon points={`${w * 0.24},${h * 0.46} ${w * 0.35},${h * 0.28} ${w * 0.47},${h * 0.46}`} fill="#F8FAFC" />
        <Polygon points={`${w * 0.38},${h * 0.85} ${w * 0.72},${h * 0.34} ${w},${h * 0.85}`} fill="#475569" />
        <Polygon points={`${w * 0.61},${h * 0.51} ${w * 0.72},${h * 0.34} ${w * 0.83},${h * 0.51}`} fill="#FFFFFF" />
        <Rect x={0} y={h * 0.82} width={w} height={h * 0.18} fill="#E2E8F0" />
      </G>
    );
  }
  if (sceneId === 11) {
    // Sakura Blossom
    return (
      <G>
        <Rect x={0} y={0} width={w} height={h} fill="#FCE7F3" />
        <Circle cx={w * 0.22} cy={h * 0.24} r={w * 0.12} fill="#F9A8D4" />
        <Rect x={0} y={h * 0.74} width={w} height={h * 0.26} fill="#86EFAC" />
        <Rect x={w * 0.46} y={h * 0.42} width={w * 0.08} height={h * 0.36} fill="#78350F" />
        <Circle cx={w * 0.5} cy={h * 0.36} r={w * 0.18} fill="#F472B6" />
        <Circle cx={w * 0.36} cy={h * 0.42} r={w * 0.13} fill="#EC4899" />
        <Circle cx={w * 0.64} cy={h * 0.42} r={w * 0.13} fill="#F9A8D4" />
      </G>
    );
  }
  if (sceneId === 12) {
    // Cyber City
    return (
      <G>
        <Rect x={0} y={0} width={w} height={h} fill="#0F172A" />
        <Circle cx={w * 0.5} cy={h * 0.34} r={w * 0.2} fill="#EC4899" />
        <Rect x={w * 0.08} y={h * 0.44} width={w * 0.18} height={h * 0.56} fill="#1E293B" />
        <Rect x={w * 0.3} y={h * 0.32} width={w * 0.22} height={h * 0.68} fill="#334155" />
        <Rect x={w * 0.56} y={h * 0.4} width={w * 0.18} height={h * 0.6} fill="#1E293B" />
        <Rect x={w * 0.78} y={h * 0.5} width={w * 0.16} height={h * 0.5} fill="#334155" />
        <Rect x={w * 0.35} y={h * 0.38} width={w * 0.12} height={h * 0.04} fill="#22D3EE" />
        <Rect x={w * 0.35} y={h * 0.48} width={w * 0.12} height={h * 0.04} fill="#22D3EE" />
        <Rect x={w * 0.6} y={h * 0.46} width={w * 0.1} height={h * 0.04} fill="#FACC15" />
      </G>
    );
  }
  if (sceneId === 13) {
    // Rainbow Valley
    return (
      <G>
        <Rect x={0} y={0} width={w} height={h} fill="#BAE6FD" />
        <Circle cx={w * 0.5} cy={h * 0.78} r={w * 0.42} fill="none" stroke="#EF4444" strokeWidth={w * 0.06} />
        <Circle cx={w * 0.5} cy={h * 0.78} r={w * 0.35} fill="none" stroke="#F59E0B" strokeWidth={w * 0.06} />
        <Circle cx={w * 0.5} cy={h * 0.78} r={w * 0.28} fill="none" stroke="#10B981" strokeWidth={w * 0.06} />
        <Circle cx={w * 0.5} cy={h * 0.78} r={w * 0.21} fill="none" stroke="#3B82F6" strokeWidth={w * 0.06} />
        <Rect x={0} y={h * 0.74} width={w} height={h * 0.26} fill="#22C55E" />
      </G>
    );
  }
  // Golden Temple (id === 14)
  return (
    <G>
      <Rect x={0} y={0} width={w} height={h} fill="#FFFBEB" />
      <Circle cx={w * 0.5} cy={h * 0.28} r={w * 0.16} fill="#FDE047" />
      <Rect x={0} y={h * 0.78} width={w} height={h * 0.22} fill="#0284C7" />
      <Rect x={w * 0.24} y={h * 0.58} width={w * 0.52} height={h * 0.2} fill="#D97706" />
      <Polygon points={`${w * 0.2},${h * 0.58} ${w * 0.8},${h * 0.58} ${w * 0.5},${h * 0.32}`} fill="#F59E0B" />
      <Rect x={w * 0.44} y={h * 0.64} width={w * 0.12} height={h * 0.14} fill="#78350F" />
    </G>
  );
};

function getShuffledSceneForGlobalIndex(globalIdx: number): number {
  if (globalIdx < SCENE_NAMES.length) {
    const rng = createRng(987654321);
    const firstBatch = Array.from({ length: SCENE_NAMES.length }, (_, i) => i);
    for (let i = firstBatch.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [firstBatch[i], firstBatch[j]] = [firstBatch[j], firstBatch[i]];
    }
    return firstBatch[globalIdx];
  }
  const procCount = TOTAL_UNIQUE_SCENES - SCENE_NAMES.length;
  const shifted = globalIdx - SCENE_NAMES.length;
  const cycle = Math.floor(shifted / procCount);
  const posInCycle = shifted % procCount;
  const rng = createRng(((cycle + 1) * 2654435761 + 313) >>> 0);
  const step = 1 + Math.floor(rng() * (procCount - 1));
  const offset = Math.floor(rng() * procCount);
  return SCENE_NAMES.length + ((offset + posInCycle * step) % procCount);
}

function buildJigsawRound(level: number, stageId: number, roundIndex: number) {
  const cfg = getRoundGridConfig(level, stageId, roundIndex);
  const { rows, cols, label: diffLabel, color: diffColor } = cfg;
  const stageNumber = (level - 1) * STAGES_PER_LEVEL + (stageId - 1);
  const globalRound = stageNumber * ROUNDS_PER_STAGE + roundIndex + 1;
  const rng = createRng((globalRound * 2654435761 + 73) >>> 0);
  const globalIdx = stageNumber * ROUNDS_PER_STAGE + roundIndex;
  const sceneId = getShuffledSceneForGlobalIndex(globalIdx);

  const hEdges: EdgeType[][] = Array.from({ length: rows - 1 }, () =>
    Array.from({ length: cols }, () => (rng() < 0.5 ? 1 : -1))
  );
  const vEdges: EdgeType[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols - 1 }, () => (rng() < 0.5 ? 1 : -1))
  );

  const pieces: JigsawPiece[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const top: EdgeType = r === 0 ? 0 : ((-hEdges[r - 1][c]) as EdgeType);
      const bottom: EdgeType = r === rows - 1 ? 0 : hEdges[r][c];
      const left: EdgeType = c === 0 ? 0 : ((-vEdges[r][c - 1]) as EdgeType);
      const right: EdgeType = c === cols - 1 ? 0 : vEdges[r][c];
      pieces.push({ id: r * cols + c, row: r, col: c, top, right, bottom, left });
    }
  }

  const initialPlaced = new Set<number>();
  if (level === 1 && stageId === 1 && roundIndex === 0) {
    initialPlaced.add(0);
  }

  const trayOrder = pieces.map((p) => p.id).filter((id) => !initialPlaced.has(id));
  for (let i = trayOrder.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [trayOrder[i], trayOrder[j]] = [trayOrder[j], trayOrder[i]];
  }

  return { rows, cols, diffLabel, diffColor, sceneId, pieces, initialPlaced, trayOrder };
}

interface DraggableJigsawTraySlotProps {
  piece: JigsawPiece | null;
  sceneId: number;
  roundIndex: number;
  rows: number;
  cols: number;
  boardCell: number;
  isSelected: boolean;
  isDraggingThis: boolean;
  disabled: boolean;
  slotSize: number;
  onTap: (pieceId: number) => void;
  onDragStart: (pieceId: number, absX: number, absY: number) => void;
  onDragMove: (absX: number, absY: number) => void;
  onDragEnd: (pieceId: number, absX: number, absY: number) => void;
  onDragCancel: () => void;
}

const DraggableJigsawTraySlot: React.FC<DraggableJigsawTraySlotProps> = ({
  piece,
  sceneId,
  roundIndex,
  rows,
  cols,
  isSelected,
  isDraggingThis,
  disabled,
  slotSize,
  onTap,
  onDragStart,
  onDragMove,
  onDragEnd,
  onDragCancel,
}) => {
  const { colors: _themeColors } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const miniCell = Math.max(30, Math.floor(slotSize * 0.56));
  const miniPad = Math.round(miniCell * 0.28);
  const svgSize = miniCell + miniPad * 2;

  const gesture = useMemo(() => {
    const tap = Gesture.Tap()
      .enabled(!disabled && Boolean(piece))
      .onEnd(() => {
        if (piece) runOnJS(onTap)(piece.id);
      });

    const pan = Gesture.Pan()
      .enabled(!disabled && Boolean(piece))
      .minDistance(4)
      .onStart((e) => {
        if (piece) runOnJS(onDragStart)(piece.id, e.absoluteX, e.absoluteY);
      })
      .onUpdate((e) => {
        runOnJS(onDragMove)(e.absoluteX, e.absoluteY);
      })
      .onEnd((e) => {
        if (piece) runOnJS(onDragEnd)(piece.id, e.absoluteX, e.absoluteY);
      })
      .onFinalize((_e, success) => {
        if (!success) runOnJS(onDragCancel)();
      });

    return Gesture.Race(pan, tap);
  }, [disabled, piece, onTap, onDragStart, onDragMove, onDragEnd, onDragCancel]);

  const d = piece
    ? buildJigsawPath(piece.top, piece.right, piece.bottom, piece.left, miniCell, miniPad)
    : '';
  const clipId = piece
    ? `tray_clip_${piece.id}_${roundIndex}_${sceneId}_${rows}x${cols}`
    : 'tray_empty';

  return (
    <GestureDetector gesture={gesture}>
      <View
        style={[
          styles.traySlot,
          { width: slotSize, height: slotSize },
          isSelected && styles.traySlotSelected,
          !piece && { opacity: 0.28 },
        ]}
      >
        {piece && !isDraggingThis && (
          <Svg width={svgSize} height={svgSize}>
            <Defs>
              <ClipPath id={clipId}>
                <Path d={d} />
              </ClipPath>
            </Defs>
            <G clipPath={`url(#${clipId})`}>
              <G transform={`translate(${miniPad - piece.col * miniCell}, ${miniPad - piece.row * miniCell})`}>
                <SceneArtwork sceneId={sceneId} w={cols * miniCell} h={rows * miniCell} />
              </G>
            </G>
            <Path d={d} fill="none" stroke="#2C241E" strokeWidth={1.6} />
          </Svg>
        )}
      </View>
    </GestureDetector>
  );
};

export const JigsawPuzzleScreen: React.FC<Props> = ({ navigation, route }) => {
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
  const maxTries = unlockedGameUpgrades.includes('jigsaw') ? MAX_TRIES + 1 : MAX_TRIES;
  const { width, height } = useWindowDimensions();

  const [hasStarted, setHasStarted] = useState(false);
  const [roundIndex, setRoundIndex] = useState(0);
  const roundData = useMemo(
    () => buildJigsawRound(level, stageId, roundIndex),
    [level, stageId, roundIndex]
  );

  const [placedIds, setPlacedIds] = useState<Set<number>>(() => new Set(roundData.initialPlaced));
  const [selectedPieceId, setSelectedPieceId] = useState<number | null>(
    () => roundData.trayOrder[0] ?? null
  );
  const [wrongCount, setWrongCount] = useState(0);
  const [failedReason, setFailedReason] = useState<string | null>(null);
  const [isCleared, setIsCleared] = useState(false);
  const [earnedCoinsCount, setEarnedCoinsCount] = useState(0);
  const [rewardText, setRewardText] = useState('STAGE CLEARED!');
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [completedRoundOverlay, setCompletedRoundOverlay] = useState<number | null>(null);

  // Drag & drop state
  const [dragPieceId, setDragPieceId] = useState<number | null>(null);
  const [hoverSlotId, setHoverSlotId] = useState<number | null>(null);
  const rootRef = useRef<ComponentRef<typeof View>>(null);
  const rootBoundsRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const boardRef = useRef<ComponentRef<typeof View>>(null);
  const boardBoundsRef = useRef<{ x: number; y: number; width: number; height: number } | null>(
    null
  );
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

  usePreventSystemBack(hasStarted && !isCleared && !failedReason);

  const maxGridDim = Math.max(roundData.cols, roundData.rows);
  const traySlotSize = Math.max(
    54,
    Math.min(
      84,
      Math.floor((Math.min(width - 32, 680) - 24) / 3),
      Math.floor(height * 0.115)
    )
  );
  const boardCell = Math.max(
    30,
    Math.min(125, Math.floor((Math.min(width - 40, height - 425, 620) - 24) / maxGridDim))
  );
  const boardPad = Math.round(boardCell * 0.28);
  const boardSvgSize = boardCell + boardPad * 2;
  const totalBoardW = roundData.cols * boardCell + boardPad * 2;
  const totalBoardH = roundData.rows * boardCell + boardPad * 2;

  // Show only 3 pieces at a time in the tray (never all together!)
  const remainingQueue = useMemo(
    () => roundData.trayOrder.filter((id) => !placedIds.has(id)),
    [roundData.trayOrder, placedIds]
  );
  const visibleTrayIds = useMemo(
    () => remainingQueue.slice(0, TRAY_VISIBLE_COUNT),
    [remainingQueue]
  );

  const measurePositions = useCallback(() => {
    rootRef.current?.measureInWindow((rx: number, ry: number) => {
      rootBoundsRef.current = { x: rx, y: ry };
    });
    boardRef.current?.measureInWindow((x: number, y: number, w: number, h: number) => {
      boardBoundsRef.current = { x, y, width: w, height: h };
    });
  }, []);

  const advanceOrWin = useCallback(
    (nextPlaced: Set<number>) => {
      if (nextPlaced.size < roundData.pieces.length) {
        const nextPick = roundData.trayOrder.find((id) => !nextPlaced.has(id)) ?? null;
        setSelectedPieceId(nextPick);
        return;
      }

      if (roundIndex + 1 < ROUNDS_PER_STAGE) {
        const nextRoundIdx = roundIndex + 1;
        const nextRound = buildJigsawRound(level, stageId, nextRoundIdx);
        if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        playSoundEffect('clear', soundEnabled);
        boardPopScale.set(0.9);
        boardPopScale.set(withSpring(1, { damping: 11, stiffness: 180 }));
        setCompletedRoundOverlay(roundIndex + 1);
        setRoundIndex(nextRoundIdx);
        setPlacedIds(new Set(nextRound.initialPlaced));
        setSelectedPieceId(nextRound.trayOrder[0] ?? null);
        setTimeout(() => {
          setCompletedRoundOverlay(null);
        }, 1400);
      } else {
        setIsCleared(true);
        const isFirstClear = !getLevelStats(level, 'jigsaw').completedStages[stageId];
        setEarnedCoinsCount(isFirstClear ? 25 : 5);
        setRewardText('STAGE CLEARED!');
        if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        playSoundEffect('clear', soundEnabled);
      }
    },
    [
      roundData.pieces.length,
      roundData.trayOrder,
      roundIndex,
      level,
      stageId,
      hapticsEnabled,
      soundEnabled,
      getLevelStats,
      boardPopScale,
    ]
  );

  const tryPlacePiece = useCallback(
    (pieceId: number, slotId: number) => {
      if (isCleared || failedReason || placedIds.has(slotId)) return;
      if (pieceId === slotId) {
        if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        playSoundEffect('snap', soundEnabled);
        boardPopScale.set(
          withSequence(
            withTiming(1.035, { duration: 90 }),
            withSpring(1, { damping: 11, stiffness: 210 })
          )
        );
        const nextPlaced = new Set(placedIds);
        nextPlaced.add(slotId);
        setPlacedIds(nextPlaced);
        advanceOrWin(nextPlaced);
      } else {
        const nextWrong = wrongCount + 1;
        setWrongCount(nextWrong);
        if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        playSoundEffect('error', soundEnabled);
        boardShakeX.set(
          withSequence(
            withTiming(-10, { duration: 55 }),
            withTiming(10, { duration: 55 }),
            withTiming(-8, { duration: 55 }),
            withTiming(8, { duration: 55 }),
            withTiming(-4, { duration: 45 }),
            withTiming(0, { duration: 45 })
          )
        );
        if (nextWrong >= maxTries) {
          setFailedReason('OUT OF TRIES!');
        }
      }
    },
    [isCleared, failedReason, placedIds, wrongCount, maxTries, hapticsEnabled, soundEnabled, advanceOrWin, boardPopScale, boardShakeX]
  );

  const computeDropSlot = useCallback(
    (absX: number, absY: number) => {
      const winLeft = absX - boardSvgSize / 2;
      const winTop = absY - boardSvgSize / 2 - Math.max(20, boardCell * 0.45);
      floatLeft.set(winLeft - rootBoundsRef.current.x);
      floatTop.set(winTop - rootBoundsRef.current.y);

      const b = boardBoundsRef.current;
      if (!b) return null;
      const centerWinX = winLeft + boardSvgSize / 2;
      const centerWinY = winTop + boardSvgSize / 2;
      const col = Math.floor((centerWinX - (b.x + boardPad)) / boardCell);
      const row = Math.floor((centerWinY - (b.y + boardPad)) / boardCell);
      if (row < 0 || row >= roundData.rows || col < 0 || col >= roundData.cols) return null;
      return row * roundData.cols + col;
    },
    [boardSvgSize, boardCell, boardPad, roundData.rows, roundData.cols, floatLeft, floatTop]
  );

  const handleDragStart = useCallback(
    (pieceId: number, absX: number, absY: number) => {
      measurePositions();
      setSelectedPieceId(pieceId);
      setDragPieceId(pieceId);
      setHoverSlotId(computeDropSlot(absX, absY));
    },
    [measurePositions, computeDropSlot]
  );

  const handleDragMove = useCallback(
    (absX: number, absY: number) => {
      setHoverSlotId(computeDropSlot(absX, absY));
    },
    [computeDropSlot]
  );

  const handleDragEnd = useCallback(
    (pieceId: number, absX: number, absY: number) => {
      const targetSlot = computeDropSlot(absX, absY);
      setDragPieceId(null);
      setHoverSlotId(null);
      if (targetSlot !== null) {
        tryPlacePiece(pieceId, targetSlot);
      }
    },
    [computeDropSlot, tryPlacePiece]
  );

  const handleDragCancel = useCallback(() => {
    setDragPieceId(null);
    setHoverSlotId(null);
  }, []);

  const performReset = useCallback(() => {
    playSoundEffect('tap', soundEnabled);
    const r0 = buildJigsawRound(level, stageId, 0);
    setRoundIndex(0);
    setPlacedIds(new Set(r0.initialPlaced));
    setSelectedPieceId(r0.trayOrder[0] ?? null);
    setWrongCount(0);
    setFailedReason(null);
    setDragPieceId(null);
    setHoverSlotId(null);
  }, [soundEnabled, level, stageId]);

  const handleResetPress = () => {
    if (isCleared) return;
    if (placedIds.size > roundData.initialPlaced.size && !failedReason) {
      Alert.alert('Reset Stage?', 'Restart all 5 jigsaw rounds from Round 1?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Reset', style: 'destructive', onPress: performReset },
      ]);
      return;
    }
    performReset();
  };

  const handleHint = () => {
    if (isCleared || failedReason || hintsRemaining <= 0) return;
    const targetId =
      selectedPieceId !== null && !placedIds.has(selectedPieceId)
        ? selectedPieceId
        : remainingQueue[0];
    if (targetId === undefined) return;
    if (!consumeHint()) return;
    if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    playSoundEffect('snap', soundEnabled);
    const nextPlaced = new Set(placedIds);
    nextPlaced.add(targetId);
    setPlacedIds(nextPlaced);
    advanceOrWin(nextPlaced);
  };

  const draggedPiece =
    dragPieceId !== null ? roundData.pieces.find((p) => p.id === dragPieceId) ?? null : null;

  return (
    <SafeAreaView
      ref={rootRef}
      onLayout={measurePositions}
      style={styles.safeArea}
      edges={['top', 'bottom']}
    >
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
            JIGSAW FIT
          </Text>
          <Text style={styles.subTitle} numberOfLines={1} adjustsFontSizeToFit>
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
            label: 'ROUND',
            value: `${roundIndex + 1} / ${ROUNDS_PER_STAGE}`,
            tone: roundIndex > 0 ? 'success' : 'default',
          },
          {
            label: 'PIECES',
            value: `${placedIds.size} / ${roundData.pieces.length}`,
            tone: placedIds.size > 0 ? 'success' : 'default',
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
        {/* Top Reference Card ("How to Make") */}
        <View style={styles.referenceRow}>
          <View style={styles.refPreviewBox}>
            <Svg width={56} height={Math.round((56 * roundData.rows) / roundData.cols)}>
              <SceneArtwork
                sceneId={roundData.sceneId}
                w={56}
                h={Math.round((56 * roundData.rows) / roundData.cols)}
              />
            </Svg>
          </View>
          <View style={styles.refTextCol}>
            <View style={styles.refBadgeRow}>
              <View style={[styles.diffBadge, { backgroundColor: roundData.diffColor }]}>
                <Text style={styles.diffBadgeText}>
                  {roundData.diffLabel} • {roundData.rows}×{roundData.cols}
                </Text>
              </View>
              <Text style={styles.sceneTitle}>{getSceneTitle(roundData.sceneId)}</Text>
            </View>
            <Text style={styles.helperText}>
              Build this picture by dragging pieces onto matching slots!
            </Text>
          </View>
        </View>

        {/* Interlocking Jigsaw Board */}
        <Animated.View
          ref={boardRef}
          onLayout={measurePositions}
          style={[
            styles.boardCard,
            activeThemeId !== 'classic' && { borderColor: gameTheme.cardBorder },
            boardAnimStyle,
          ]}
        >
          <View style={{ width: totalBoardW, height: totalBoardH, position: 'relative' }}>
            {roundData.pieces.map((piece) => {
              const isPlaced = placedIds.has(piece.id);
              const isHovered = hoverSlotId === piece.id && !isPlaced;
              const d = buildJigsawPath(
                piece.top,
                piece.right,
                piece.bottom,
                piece.left,
                boardCell,
                boardPad
              );
              const clipId = `board_clip_${piece.id}_${roundIndex}_${roundData.sceneId}_${roundData.rows}x${roundData.cols}`;

              return (
                <Pressable
                  key={piece.id}
                  onPress={() => {
                    if (selectedPieceId !== null) tryPlacePiece(selectedPieceId, piece.id);
                  }}
                  style={{
                    position: 'absolute',
                    left: piece.col * boardCell,
                    top: piece.row * boardCell,
                    width: boardSvgSize,
                    height: boardSvgSize,
                    zIndex: isPlaced ? 2 : 1,
                  }}
                >
                  <Svg width={boardSvgSize} height={boardSvgSize}>
                    {isPlaced ? (
                      <>
                        <Defs>
                          <ClipPath id={clipId}>
                            <Path d={d} />
                          </ClipPath>
                        </Defs>
                        <G clipPath={`url(#${clipId})`}>
                          <G
                            transform={`translate(${boardPad - piece.col * boardCell}, ${boardPad - piece.row * boardCell})`}
                          >
                            <SceneArtwork
                              sceneId={roundData.sceneId}
                              w={roundData.cols * boardCell}
                              h={roundData.rows * boardCell}
                            />
                          </G>
                        </G>
                        <Path d={d} fill="none" stroke="#1E1A16" strokeWidth={1.8} />
                      </>
                    ) : (
                      <Path
                        d={d}
                        fill={isHovered ? 'rgba(247, 201, 72, 0.35)' : 'rgba(130, 110, 90, 0.08)'}
                        stroke={isHovered ? _themeColors.accentRed : _themeColors.unlockedBorder}
                        strokeWidth={isHovered ? 2 : 1.2}
                        strokeDasharray="4,3"
                      />
                    )}
                  </Svg>
                </Pressable>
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
              const res = completeStage(level, stageId, 'jigsaw');
              if (res.earnedCoins > 0) playSoundEffect('coin', soundEnabled);
              setIsCleared(false);
              if (stageId < STAGES_PER_LEVEL) {
                navigation.replace('StageSelect', {
                  mode: 'jigsaw',
                  level,
                  autoAdvance: { fromStage: stageId, nextLevel: level, nextStage: stageId + 1 },
                });
              } else if (level < TOTAL_LEVELS) {
                navigation.replace('StageSelect', {
                  mode: 'jigsaw',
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

        {/* 3-Slot Active Piece Tray (Pieces appear 3 at a time, not all together) */}
        <View style={styles.traySection}>
          <View style={styles.trayHeaderRow}>
            <Text style={styles.trayLabel}>
              DRAG OR TAP PIECE ({remainingQueue.length} LEFT)
            </Text>
            <HintButton onPress={handleHint} hintsRemaining={hintsRemaining} />
          </View>
          <View style={styles.trayRow}>
            {[0, 1, 2].map((slotIdx) => {
              const pid = visibleTrayIds[slotIdx];
              const piece = pid !== undefined ? roundData.pieces[pid] : null;
              return (
                <DraggableJigsawTraySlot
                  key={slotIdx}
                  piece={piece}
                  sceneId={roundData.sceneId}
                  roundIndex={roundIndex}
                  rows={roundData.rows}
                  cols={roundData.cols}
                  boardCell={boardCell}
                  isSelected={Boolean(piece && selectedPieceId === piece.id)}
                  isDraggingThis={Boolean(piece && dragPieceId === piece.id)}
                  disabled={isCleared || Boolean(failedReason)}
                  slotSize={traySlotSize}
                  onTap={(id) => {
                    if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    playSoundEffect('tap', soundEnabled);
                    setSelectedPieceId(id);
                  }}
                  onDragStart={handleDragStart}
                  onDragMove={handleDragMove}
                  onDragEnd={handleDragEnd}
                  onDragCancel={handleDragCancel}
                />
              );
            })}
          </View>
        </View>
      </View>

      <AdBannerBar />

      {/* Floating Dragged Jigsaw Piece */}
      {draggedPiece && (
        <Animated.View pointerEvents="none" style={[styles.floatingPiece, floatingAnimStyle]}>
          <Svg width={boardSvgSize} height={boardSvgSize}>
            <Defs>
              <ClipPath id={`float_clip_${draggedPiece.id}_${roundIndex}_${roundData.sceneId}`}>
                <Path
                  d={buildJigsawPath(
                    draggedPiece.top,
                    draggedPiece.right,
                    draggedPiece.bottom,
                    draggedPiece.left,
                    boardCell,
                    boardPad
                  )}
                />
              </ClipPath>
            </Defs>
            <G clipPath={`url(#float_clip_${draggedPiece.id}_${roundIndex}_${roundData.sceneId})`}>
              <G
                transform={`translate(${boardPad - draggedPiece.col * boardCell}, ${boardPad - draggedPiece.row * boardCell})`}
              >
                <SceneArtwork
                  sceneId={roundData.sceneId}
                  w={roundData.cols * boardCell}
                  h={roundData.rows * boardCell}
                />
              </G>
            </G>
            <Path
              d={buildJigsawPath(
                draggedPiece.top,
                draggedPiece.right,
                draggedPiece.bottom,
                draggedPiece.left,
                boardCell,
                boardPad
              )}
              fill="none"
              stroke={_themeColors.accentRed}
              strokeWidth={2.2}
            />
          </Svg>
        </Animated.View>
      )}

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
        modeName="Jigsaw Fit"
        level={level}
        stageId={stageId}
        roundsLabel={`${ROUNDS_PER_STAGE} Rounds`}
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
  title: { fontSize: 18, fontWeight: '900', color: '#0077B6', letterSpacing: 1.2 },
  subTitle: { fontSize: 12, fontWeight: '800', color: COLORS.textSecondary, marginTop: 2 },
  scrollBody: {
    flex: 1,
    width: '100%',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  referenceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    maxWidth: 680,
    backgroundColor: COLORS.cardBackground,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: COLORS.unlockedBorder,
    padding: 6,
  },
  refPreviewBox: {
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: COLORS.unlockedBorder,
  },
  refTextCol: { flex: 1, gap: 3 },
  refBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  diffBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  diffBadgeText: { fontSize: 9.5, fontWeight: '900', color: COLORS.white, letterSpacing: 0.6 },
  sceneTitle: { fontSize: 12, fontWeight: '900', color: COLORS.textPrimary },
  helperText: { fontSize: 11.5, fontWeight: '600', color: COLORS.textSecondary, lineHeight: 15 },
  boardCard: {
    position: 'relative',
    alignSelf: 'center',
    marginVertical: 4,
    padding: 6,
    borderRadius: 16,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 2,
    borderColor: COLORS.unlockedBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  traySection: {
    width: '100%',
    maxWidth: 680,
    gap: 8,
  },
  trayHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  trayLabel: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.textSecondary,
    letterSpacing: 0.7,
  },
  trayRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
  },
  traySlot: {
    borderRadius: 14,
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
  floatingPiece: {
    position: 'absolute',
    top: 0,
    left: 0,
    zIndex: 60,
    opacity: 0.94,
  },
});
