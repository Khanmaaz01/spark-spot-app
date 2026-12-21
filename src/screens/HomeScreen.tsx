import React, { useEffect, useState, useMemo } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CompositeScreenProps } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { AnimatedBackground } from '../components/AnimatedBackground';
import { AdBannerBar } from '../components/AdManager';
import { MatchstickSegment } from '../components/MatchstickSVG';
import { SpinWheelModal } from '../components/SpinWheelModal';
import { useGame } from '../context/GameContext';
import {
  STAGES_PER_LEVEL,
  TOTAL_LEVELS,
  ThemeColors,
} from '../theme';
import { GameMode, MainTabParamList, RootStackParamList } from '../types/puzzle';
import { playSoundEffect } from '../utils/soundEffects';
import { useResponsive } from '../utils/responsive';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Home'>,
  NativeStackScreenProps<RootStackParamList>
>;

interface ModeCardDef {
  mode: GameMode;
  title: string;
  tagline: string;
  tag: string;
  icon: keyof typeof Ionicons.glyphMap;
  accent: string;
  iconBg: string;
}

const MODE_CARDS: ModeCardDef[] = [
  { mode: 'matchstick', title: 'Matchstick', tagline: 'Move sticks!', tag: 'CLASSIC', icon: 'flame', accent: '#E53935', iconBg: '#FFEBEE' },
  { mode: 'block', title: 'Block 8×8', tagline: 'Fit blocks!', tag: 'POPULAR', icon: 'apps', accent: '#43A047', iconBg: '#E8F5E9' },
  { mode: 'spark', title: 'Spark Focus', tagline: 'Track the Spark!', tag: 'IQ', icon: 'scan', accent: '#7C3AED', iconBg: '#F3E8FF' },
  { mode: 'fireleap', title: 'Spark Finder', tagline: 'Find the box!', tag: 'IQ', icon: 'eye', accent: '#D97706', iconBg: '#FEF3C7' },
  { mode: 'crush', title: 'Color Flow', tagline: 'Link dots!', tag: 'FUN', icon: 'git-commit', accent: '#DB2777', iconBg: '#FCE7F3' },
  { mode: 'math', title: 'Color Sort', tagline: 'Pour colors!', tag: 'RELAX', icon: 'color-filter', accent: '#0284C7', iconBg: '#E0F2FE' },
  { mode: 'word', title: 'Word Find', tagline: 'Find words!', tag: 'FUN', icon: 'text', accent: '#EA580C', iconBg: '#FFEDD5' },
  { mode: 'jigsaw', title: 'Jigsaw', tagline: 'Build art!', tag: 'ART', icon: 'extension-puzzle', accent: '#4338CA', iconBg: '#E0E7FF' },
  { mode: 'memory', title: 'Memory', tagline: 'Match cards!', tag: 'SHARP', icon: 'albums', accent: '#0D9488', iconBg: '#CCFBF1' },
  { mode: 'riddle', title: 'Riddle', tagline: 'Brain quiz!', tag: 'LOGIC', icon: 'help-buoy', accent: '#9333EA', iconBg: '#F3E5F5' },
];

const MODE_NAMES: Record<GameMode, string> = {
  matchstick: 'MATCHSTICK',
  math: 'COLOR SORT',
  riddle: 'RIDDLE QUEST',
  block: 'BLOCK 8×8',
  memory: 'MEMORY MATCH',
  word: 'WORD SCRAMBLE',
  crush: 'COLOR FLOW',
  jigsaw: 'JIGSAW FIT',
  spark: 'SPARK FOCUS',
  fireleap: 'SPARK FINDER',
};

const ModeCardIcon: React.FC<{ card: ModeCardDef }> = ({ card }) => {
  if (card.mode === 'matchstick') {
    return (
      <Svg width={24} height={24} viewBox="0 0 24 24">
        <Line x1={5} y1={19} x2={17} y2={7} stroke="#B5843D" strokeWidth={3.6} strokeLinecap="round" />
        <Line x1={5} y1={19} x2={16} y2={8} stroke="#D4A359" strokeWidth={2.4} strokeLinecap="round" />
        <Circle cx={17.5} cy={6.5} r={3.4} fill="#D93829" />
        <Circle cx={16.7} cy={5.7} r={1.1} fill="#FF8A7A" />
      </Svg>
    );
  }
  if (card.mode === 'math') {
    return (
      <Svg width={24} height={24} viewBox="0 0 24 24">
        <Rect x={7} y={3} width={10} height={18} rx={5} fill="#FFFFFF" stroke="#1E3A5F" strokeWidth={1.6} />
        <Rect x={8.5} y={14} width={7} height={5} rx={2.5} fill="#D93829" />
        <Rect x={8.5} y={10} width={7} height={4} fill="#EAB308" />
        <Rect x={8.5} y={6} width={7} height={4} fill="#2563EB" />
      </Svg>
    );
  }
  return <Ionicons name={card.icon} size={26} color={card.accent} />;
};

const HeroModeArtwork: React.FC<{ mode: GameMode }> = ({ mode }) => {
  if (mode === 'jigsaw') {
    return (
      <Svg width={74} height={64} viewBox="0 0 74 64">
        {/* Top-left blue jigsaw piece */}
        <Path
          d="M12 10 H36 V22 C41 22 41 30 36 30 V36 H27 C27 41 19 41 19 36 H12 Z"
          fill="#1E6FD9"
          stroke="#1E1A16"
          strokeWidth={1.6}
        />
        {/* Top-right gold jigsaw piece */}
        <Path
          d="M36 10 H60 V36 H51 C51 41 43 41 43 36 H36 V30 C41 30 41 22 36 22 Z"
          fill="#F7C948"
          stroke="#1E1A16"
          strokeWidth={1.6}
        />
        {/* Bottom-left green jigsaw piece */}
        <Path
          d="M12 36 H19 C19 41 27 41 27 36 H36 V44 C41 44 41 52 36 52 V56 H12 Z"
          fill="#2E7D32"
          stroke="#1E1A16"
          strokeWidth={1.6}
        />
        {/* Bottom-right red jigsaw piece */}
        <Path
          d="M38 38 H45 C45 43 53 43 53 38 H62 V58 H38 V52 C43 52 43 44 38 44 Z"
          fill="#D93829"
          stroke="#1E1A16"
          strokeWidth={1.6}
          opacity={0.92}
        />
      </Svg>
    );
  }
  if (mode === 'crush') {
    return (
      <Svg width={74} height={64} viewBox="0 0 74 64">
        {/* Top-left Red Matchstick */}
        <Rect x={10} y={6} width={24} height={24} rx={7} fill="#FDECEB" stroke="#D93829" strokeWidth={1.8} />
        <Line x1={22} y1={25} x2={22} y2={15} stroke="#C99A5B" strokeWidth={3.2} strokeLinecap="round" />
        <Ellipse cx={22} cy={13.5} rx={3.8} ry={4.6} fill="#D93829" />

        {/* Top-right Gold Matchstick */}
        <Rect x={40} y={6} width={24} height={24} rx={7} fill="#FEF6DF" stroke="#D48806" strokeWidth={1.8} />
        <Line x1={52} y1={25} x2={52} y2={15} stroke="#C99A5B" strokeWidth={3.2} strokeLinecap="round" />
        <Ellipse cx={52} cy={13.5} rx={3.8} ry={4.6} fill="#F7C948" />

        {/* Bottom-left Blue Matchstick */}
        <Rect x={10} y={34} width={24} height={24} rx={7} fill="#E4F4FB" stroke="#0077B6" strokeWidth={1.8} />
        <Line x1={22} y1={53} x2={22} y2={43} stroke="#C99A5B" strokeWidth={3.2} strokeLinecap="round" />
        <Ellipse cx={22} cy={41.5} rx={3.8} ry={4.6} fill="#0077B6" />

        {/* Bottom-right Green Matchstick */}
        <Rect x={40} y={34} width={24} height={24} rx={7} fill="#EAF5EA" stroke="#2E7D32" strokeWidth={1.8} />
        <Line x1={52} y1={53} x2={52} y2={43} stroke="#C99A5B" strokeWidth={3.2} strokeLinecap="round" />
        <Ellipse cx={52} cy={41.5} rx={3.8} ry={4.6} fill="#2E7D32" />
      </Svg>
    );
  }
  if (mode === 'math') {
    return (
      <Svg width={74} height={64} viewBox="0 0 74 64">
        <Rect x={10} y={10} width={14} height={44} rx={7} fill="#E6EEF8" stroke="#1E3A5F" strokeWidth={1.6} />
        <Rect x={12} y={40} width={10} height={12} rx={4} fill="#D93829" />
        <Rect x={12} y={29} width={10} height={11} fill="#D93829" />
        <Rect x={12} y={19} width={10} height={10} fill="#EAB308" />

        <Rect x={30} y={10} width={14} height={44} rx={7} fill="#E6EEF8" stroke="#1E3A5F" strokeWidth={1.6} />
        <Rect x={32} y={40} width={10} height={12} rx={4} fill="#2563EB" />
        <Rect x={32} y={29} width={10} height={11} fill="#2563EB" />
        <Rect x={32} y={19} width={10} height={10} fill="#16A34A" />

        <Rect x={50} y={10} width={14} height={44} rx={7} fill="#E6EEF8" stroke="#1E3A5F" strokeWidth={1.6} />
        <Rect x={52} y={40} width={10} height={12} rx={4} fill="#16A34A" />
        <Rect x={52} y={29} width={10} height={11} fill="#EAB308" />
      </Svg>
    );
  }
  if (mode === 'riddle') {
    return (
      <Svg width={74} height={64} viewBox="0 0 74 64">
        <Circle cx={37} cy={32} r={24} fill="#EFE6F5" stroke="#6A1B4D" strokeWidth={2} />
        <SvgText x={37} y={42} fontSize={30} fontWeight="bold" fill="#6A1B4D" textAnchor="middle">?</SvgText>
      </Svg>
    );
  }
  if (mode === 'block') {
    return (
      <Svg width={74} height={64} viewBox="0 0 74 64">
        <Rect x={11} y={6} width={16} height={16} rx={4} fill="#2E7D32" />
        <Rect x={29} y={6} width={16} height={16} rx={4} fill="#2E7D32" />
        <Rect x={47} y={6} width={16} height={16} rx={4} fill="#E5DFD2" />
        <Rect x={11} y={24} width={16} height={16} rx={4} fill="#2E7D32" />
        <Rect x={29} y={24} width={16} height={16} rx={4} fill="#F7C948" />
        <Rect x={47} y={24} width={16} height={16} rx={4} fill="#F7C948" />
        <Rect x={11} y={42} width={16} height={16} rx={4} fill="#E5DFD2" />
        <Rect x={29} y={42} width={16} height={16} rx={4} fill="#D93829" />
        <Rect x={47} y={42} width={16} height={16} rx={4} fill="#D93829" />
      </Svg>
    );
  }
  if (mode === 'memory') {
    return (
      <Svg width={74} height={64} viewBox="0 0 74 64">
        <G transform="rotate(-8 24 32)">
          <Rect x={10} y={10} width={28} height={38} rx={6} fill="#E4F4FB" stroke="#0077B6" strokeWidth={2} />
          <Circle cx={24} cy={29} r={7} fill="#0077B6" />
        </G>
        <G transform="rotate(8 48 32)">
          <Rect x={34} y={12} width={28} height={38} rx={6} fill="#FEF6DF" stroke="#D48806" strokeWidth={2} />
          <SvgText x={48} y={37} fontSize={18} fontWeight="bold" fill="#D48806" textAnchor="middle">★</SvgText>
        </G>
      </Svg>
    );
  }
  if (mode === 'word') {
    return (
      <Svg width={74} height={64} viewBox="0 0 74 64">
        <Rect x={6} y={16} width={20} height={28} rx={5} fill="#FDF0E2" stroke="#B55400" strokeWidth={1.8} />
        <SvgText x={16} y={36} fontSize={16} fontWeight="bold" fill="#B55400" textAnchor="middle">A</SvgText>
        <Rect x={28} y={12} width={20} height={28} rx={5} fill="#FEF6DF" stroke="#D48806" strokeWidth={1.8} />
        <SvgText x={38} y={32} fontSize={16} fontWeight="bold" fill="#D48806" textAnchor="middle">B</SvgText>
        <Rect x={50} y={20} width={20} height={28} rx={5} fill="#FDECEB" stroke="#D93829" strokeWidth={1.8} />
        <SvgText x={60} y={40} fontSize={16} fontWeight="bold" fill="#D93829" textAnchor="middle">C</SvgText>
      </Svg>
    );
  }
  if (mode === 'fireleap') {
    return (
      <Svg width={74} height={64} viewBox="0 0 74 64">
        {/* 3D Matchstick Box */}
        <Rect x={10} y={14} width={36} height={42} rx={6} fill="#9A6B2F" stroke="#5C3A14" strokeWidth={1.6} />
        <Rect x={10} y={42} width={36} height={14} rx={4} fill="#B91C1C" stroke="#450A0A" strokeWidth={1.2} />
        <Circle cx={19} cy={49} r={1.4} fill="#FCA5A5" />
        <Circle cx={28} cy={49} r={1.4} fill="#FCA5A5" />
        <Circle cx={37} cy={49} r={1.4} fill="#FCA5A5" />
        <Rect x={12} y={8} width={32} height={36} rx={5} fill="#F5D08A" stroke="#8A5A1E" strokeWidth={1.5} />
        <Rect x={17} y={13} width={22} height={26} rx={4} fill="#FFFBEB" stroke="#D97706" strokeWidth={1.2} />
        <Path d="M28 17 C31 21, 34 23, 32 28 C31 31, 29.5 32, 28 32 C26.5 32, 25 31, 24 28 C22 23, 25 21, 28 17 Z" fill="#F97316" />
        {/* Spark Person peeking beside the Matchbox */}
        <Path d="M56 12 C60 17, 65 20, 63 26 C62 30, 59 32, 56 32 C53 32, 50 30, 49 26 C47 20, 52 17, 56 12 Z" fill="#FF4D00" />
        <Path d="M56 17 C58 20, 60 23, 59 27 C58 29, 57 30, 56 30 C55 30, 54 29, 53 27 C52 23, 54 20, 56 17 Z" fill="#FFE600" />
        <Ellipse cx={56} cy={32} rx={9} ry={8} fill="#E63928" stroke="#9E1B10" strokeWidth={1.5} />
        <Circle cx={52.5} cy={31.5} r={2} fill="#FFFFFF" />
        <Circle cx={59.5} cy={31.5} r={2} fill="#FFFFFF" />
        <Circle cx={52.8} cy={31.6} r={1} fill="#1E1B18" />
        <Circle cx={59.8} cy={31.6} r={1} fill="#1E1B18" />
        <Rect x={48} y={39} width={16} height={15} rx={7} fill="#E5B363" stroke="#9A6622" strokeWidth={1.4} />
        <Rect x={48} y={47} width={16} height={3.5} rx={1.5} fill="#D93829" />
        <Circle cx={56} cy={48.8} r={2} fill="#FFD600" />
      </Svg>
    );
  }
  if (mode === 'spark') {
    return (
      <Svg width={74} height={64} viewBox="0 0 74 64">
        {/* Left Golden-Orange Spark Person */}
        <Path d="M18 16 C21 20, 24 22, 23 27 C22 30, 20 31, 18 31 C16 31, 14 30, 13 27 C12 22, 15 20, 18 16 Z" fill="#F97316" />
        <Ellipse cx={18} cy={32} rx={7.5} ry={6.5} fill="#F59E0B" stroke="#B45309" strokeWidth={1.3} />
        <Circle cx={15.5} cy={31.5} r={1.6} fill="#FFFFFF" />
        <Circle cx={20.5} cy={31.5} r={1.6} fill="#FFFFFF" />
        <Rect x={11.5} y={38} width={13} height={12} rx={5.5} fill="#FDE68A" stroke="#D97706" strokeWidth={1.3} />

        {/* Right Golden-Orange Spark Person */}
        <Path d="M56 16 C59 20, 62 22, 61 27 C60 30, 58 31, 56 31 C54 31, 52 30, 51 27 C50 22, 53 20, 56 16 Z" fill="#F97316" />
        <Ellipse cx={56} cy={32} rx={7.5} ry={6.5} fill="#F59E0B" stroke="#B45309" strokeWidth={1.3} />
        <Circle cx={53.5} cy={31.5} r={1.6} fill="#FFFFFF" />
        <Circle cx={58.5} cy={31.5} r={1.6} fill="#FFFFFF" />
        <Rect x={49.5} y={38} width={13} height={12} rx={5.5} fill="#FDE68A" stroke="#D97706" strokeWidth={1.3} />

        {/* Center Red Target Spark Person */}
        <Path d="M37 8 C41 13, 45 16, 44 22 C43 26, 40 28, 37 28 C34 28, 31 26, 30 22 C29 16, 33 13, 37 8 Z" fill="#DC2626" />
        <Path d="M37 13 C39 16, 41 19, 40 23 C39.5 25, 38.2 26, 37 26 C35.8 26, 34.5 25, 34 23 C33 19, 35 16, 37 13 Z" fill="#FDE047" />
        <Ellipse cx={37} cy={29} rx={9} ry={8} fill="#EF4444" stroke="#991B1B" strokeWidth={1.5} />
        <Circle cx={33.8} cy={28.5} r={2} fill="#FFFFFF" />
        <Circle cx={40.2} cy={28.5} r={2} fill="#FFFFFF" />
        <Circle cx={34} cy={28.6} r={1} fill="#1E1B18" />
        <Circle cx={40.4} cy={28.6} r={1} fill="#1E1B18" />
        <Rect x={29} y={36.5} width={16} height={15} rx={7} fill="#FCA5A5" stroke="#B91C1C" strokeWidth={1.4} />
        <Rect x={29} y={44.5} width={16} height={3.5} rx={1.5} fill="#991B1B" />
        <Circle cx={37} cy={46.3} r={2} fill="#FACC15" />
      </Svg>
    );
  }
  return (
    <Svg width={74} height={64} viewBox="0 0 74 64">
      <MatchstickSegment x1={12} y1={14} x2={62} y2={14} active={true} />
      <MatchstickSegment x1={62} y1={14} x2={62} y2={52} active={true} />
      <MatchstickSegment x1={12} y1={52} x2={62} y2={52} active={true} />
      <MatchstickSegment x1={12} y1={14} x2={12} y2={52} active={false} />
    </Svg>
  );
};

export const HomeScreen: React.FC<Props> = ({ navigation }) => {
  const { colors: _themeColors } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const { width, isCoverOrCompact, isTabletOrUnfolded, pagePadding } = useResponsive();
  const {
    modes,
    coins,
    hintsRemaining,
    completedCount,
    canFreeSpin,
    hapticsEnabled,
    soundEnabled,
    remoteConfig,
    getLevelStats,
  } = useGame();

  const [selectedMode, setSelectedMode] = useState<GameMode>('matchstick');
  const activeModeData = modes[selectedMode];
  const currentLevel = activeModeData.currentLevel;
  const currentStats = getLevelStats(currentLevel, selectedMode);

  const floatY = useSharedValue(0);
  const [spinVisible, setSpinVisible] = useState(false);

  useEffect(() => {
    floatY.value = withRepeat(
      withSequence(
        withTiming(-4, { duration: 1400 }),
        withTiming(0, { duration: 1400 })
      ),
      -1,
      true
    );
  }, [floatY]);

  const heroAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: floatY.value }],
  }));

  const handleContinue = () => {
    if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    playSoundEffect('tap', soundEnabled);
    if (selectedMode === 'matchstick') {
      navigation.navigate('Gameplay', { level: currentLevel, stageId: currentStats.unlockedStage });
    } else if (selectedMode === 'math') {
      navigation.navigate('MathPuzzle', { level: currentLevel, stageId: currentStats.unlockedStage });
    } else if (selectedMode === 'riddle') {
      navigation.navigate('RiddlePuzzle', { level: currentLevel, stageId: currentStats.unlockedStage });
    } else if (selectedMode === 'block') {
      navigation.navigate('BlockPuzzle', { level: currentLevel, stageId: currentStats.unlockedStage });
    } else if (selectedMode === 'memory') {
      navigation.navigate('MemoryPuzzle', { level: currentLevel, stageId: currentStats.unlockedStage });
    } else if (selectedMode === 'word') {
      navigation.navigate('WordPuzzle', { level: currentLevel, stageId: currentStats.unlockedStage });
    } else if (selectedMode === 'crush') {
      navigation.navigate('CrushPuzzle', { level: currentLevel, stageId: currentStats.unlockedStage });
    } else if (selectedMode === 'jigsaw') {
      navigation.navigate('JigsawPuzzle', { level: currentLevel, stageId: currentStats.unlockedStage });
    } else if (selectedMode === 'spark') {
      navigation.navigate('SparkPuzzle', { level: currentLevel, stageId: currentStats.unlockedStage });
    } else {
      navigation.navigate('FireLeapPuzzle', { level: currentLevel, stageId: currentStats.unlockedStage });
    }
  };

  const handleOpenMode = (mode: GameMode) => {
    if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    playSoundEffect('tap', soundEnabled);
    setSelectedMode(mode);
    navigation.navigate('StageSelect', {
      mode,
      level: Math.max(modes[mode].currentLevel, modes[mode].unlockedLevel),
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AnimatedBackground />

      {/* Top Bar with Player Avatar & Wallet */}
      <View style={styles.topBar}>
        <View style={{ flex: 1, minWidth: 0, paddingRight: 8 }}>
          <Text style={styles.brandSub} numberOfLines={1}>
            MATCHSTICK
          </Text>
          <Text style={styles.brandTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
            MIND PUZZLE
          </Text>
        </View>

        <View style={[styles.walletRow, { flexShrink: 0 }]}>
          <View style={styles.walletPill}>
            <Ionicons name="star" size={13} color={_themeColors.matchWoodShadow} />
            <Text style={styles.walletText} numberOfLines={1}>{coins.toLocaleString()}</Text>
          </View>
          <View style={[styles.walletPill, { backgroundColor: _themeColors.hintYellow }]}>
            <Ionicons name="bulb" size={13} color="#2C241E" />
            <Text style={[styles.walletText, { color: '#2C241E' }]} numberOfLines={1}>{hintsRemaining}</Text>
          </View>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.listContent,
          {
            paddingHorizontal: pagePadding,
            paddingBottom: 92,
            ...(isTabletOrUnfolded
              ? { maxWidth: 820, width: '100%', alignSelf: 'center' as const }
              : {}),
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Remote Admin Announcement Banner (if set in Admin Panel) */}
        {remoteConfig.announcementText ? (
          <View style={styles.announcementBanner}>
            <Ionicons name="megaphone" size={16} color={_themeColors.white} />
            <Text style={styles.announcementText}>{remoteConfig.announcementText}</Text>
          </View>
        ) : null}

        {/* Hero Quick-Play Card */}
        <View style={[styles.heroCard, { borderRadius: 24, borderWidth: 2.5, borderBottomWidth: 6, borderColor: _themeColors.hintYellowDark }]}>
          <View style={styles.heroTop}>
            <View style={styles.heroInfo}>
              <View style={{ alignSelf: 'flex-start', backgroundColor: _themeColors.accentRed, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, marginBottom: 6 }}>
                <Text style={{ fontSize: 10, fontWeight: '900', color: '#FFFFFF', letterSpacing: 0.8 }}>
                  QUICK PLAY
                </Text>
              </View>
              <Text style={styles.heroLevelText}>
                {MODE_NAMES[selectedMode]}
              </Text>
              <Text style={styles.heroProgressText}>
                Level {currentLevel} of {TOTAL_LEVELS} • Stage {currentStats.unlockedStage}
              </Text>
            </View>

            <Animated.View style={[styles.heroArt, heroAnimStyle]}>
              <HeroModeArtwork mode={selectedMode} />
            </Animated.View>
          </View>

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${Math.max(6, Math.round(
                    (currentStats.completedCount / STAGES_PER_LEVEL) * 100
                  ))}%`,
                },
              ]}
            />
          </View>

          <View style={styles.heroActions}>
            <Pressable
              onPress={handleContinue}
              style={({ pressed }) => [
                styles.playBtn,
                { borderRadius: 16, borderWidth: 2, borderBottomWidth: 4, borderColor: _themeColors.hintYellowDark },
                pressed && styles.pressed,
              ]}
            >
              <Ionicons name="play-circle" size={22} color="#2C241E" />
              <Text style={[styles.playBtnText, { color: '#2C241E', fontSize: 15 }]}>
                PLAY STAGE {currentStats.unlockedStage}!
              </Text>
            </Pressable>

            <Pressable
              onPress={() => handleOpenMode(selectedMode)}
              style={({ pressed }) => [styles.stagesBtn, { borderRadius: 16, width: 52 }, pressed && styles.pressed]}
            >
              <Ionicons name="grid" size={20} color={_themeColors.textPrimary} />
            </Pressable>
          </View>
        </View>

        {/* Brain Modes Arcade with Playful Kid-Friendly Cards */}
        <View style={styles.modesHeaderRow}>
          <Text style={styles.modesHeader}>PICK A GAME ({MODE_CARDS.length} FUN GAMES)</Text>
          <Text style={styles.totalClearedText}>★ {completedCount} Cleared</Text>
        </View>

        <View style={styles.modesGrid}>
          {MODE_CARDS.map((card) => {
            const mData = modes[card.mode];
            const lvlStats = getLevelStats(mData.currentLevel, card.mode);
            const pct = Math.round((lvlStats.completedCount / STAGES_PER_LEVEL) * 100);
            const isSelected = selectedMode === card.mode;

            return (
              <Pressable
                key={card.mode}
                onPress={() => handleOpenMode(card.mode)}
                style={({ pressed }) => [
                  styles.modeCard,
                  {
                    backgroundColor: card.iconBg,
                    borderColor: card.accent,
                    borderBottomWidth: 5,
                  },
                  isTabletOrUnfolded && { width: width >= 980 ? '18.8%' : '48.6%' },
                  isCoverOrCompact && { padding: 10 },
                  isSelected && { transform: [{ scale: 1.01 }] },
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.modeCardTop}>
                  <View
                    style={[
                      styles.modeIconBox,
                      {
                        backgroundColor: _themeColors.cardBackground,
                        borderWidth: 1.5,
                        borderColor: card.accent,
                      },
                    ]}
                  >
                    <ModeCardIcon card={card} />
                  </View>
                  <View style={[styles.modeTagPill, { backgroundColor: card.accent }]}>
                    <Text style={[styles.modeTagText, { color: _themeColors.white }]}>
                      LV.{mData.currentLevel}
                    </Text>
                  </View>
                </View>

                <Text style={[styles.modeTitle, { color: '#1F1A17' }]} numberOfLines={1} adjustsFontSizeToFit>
                  {card.title}
                </Text>
                <Text style={[styles.modeTagline, { color: '#5B5048' }]} numberOfLines={1}>
                  {card.tagline}
                </Text>

                <View style={styles.modeProgressTrack}>
                  <View
                    style={[
                      styles.modeProgressFill,
                      { width: `${pct}%`, backgroundColor: card.accent },
                    ]}
                  />
                </View>

                <View style={styles.modeBottomRow}>
                  <Text style={[styles.modeSub, { color: card.accent }]} numberOfLines={1}>
                    {lvlStats.completedCount}/{STAGES_PER_LEVEL}
                  </Text>
                  <View style={[styles.modePlayPill, { backgroundColor: card.accent }]}>
                    <Ionicons name="play" size={11} color={_themeColors.white} />
                    <Text style={styles.modePlayText}>PLAY!</Text>
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>

        {/* Spin & Win Banner */}
        <Pressable
          onPress={() => {
            if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            playSoundEffect('tap', soundEnabled);
            setSpinVisible(true);
          }}
          style={({ pressed }) => [styles.spinBanner, { borderRadius: 20, borderWidth: 2, borderBottomWidth: 5 }, pressed && styles.pressed]}
        >
          <View style={[styles.spinBannerLeft, { flex: 1 }]}>
            <View style={styles.spinIconCircle}>
              <Ionicons name="aperture" size={22} color={_themeColors.textPrimary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.spinBannerTitle}>LUCKY SPIN WHEEL</Text>
              <Text style={styles.spinBannerSub} numberOfLines={2}>
                {canFreeSpin
                  ? 'Tap to spin & win free Stars and Hints!'
                  : 'Spin for bonus Stars & Hints!'}
              </Text>
            </View>
          </View>
          <View style={styles.spinCtaPill}>
            <Text style={styles.spinCtaText}>{canFreeSpin ? 'FREE!' : 'SPIN'}</Text>
          </View>
        </Pressable>
      </ScrollView>

      <AdBannerBar />

      <SpinWheelModal visible={spinVisible} onClose={() => setSpinVisible(false)} />
    </SafeAreaView>
  );
};

const makeStyles = (COLORS: ThemeColors) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.unlockedBorder,
  },
  brandSub: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.textSecondary,
    letterSpacing: 1.8,
  },
  brandTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: COLORS.accentRed,
    letterSpacing: 1.2,
  },
  walletRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  walletPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.unlockedBorder,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  walletText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  listContent: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 92,
  },
  announcementBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.accentRed,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 10,
  },
  announcementText: {
    flex: 1,
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '800',
  },
  sloganCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 9,
    paddingHorizontal: 14,
    marginBottom: 10,
    borderRadius: 10,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.unlockedBorder,
  },
  sloganText: {
    fontSize: 13,
    fontWeight: '800',
    fontStyle: 'italic',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  syncedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: COLORS.tintGreen,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
  },
  syncedText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2E7D32',
  },
  savePromptBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.unlockedTile,
    borderWidth: 1.2,
    borderColor: COLORS.accentRed,
    borderRadius: 12,
    padding: 11,
    marginBottom: 12,
    gap: 10,
  },
  savePromptLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    flex: 1,
  },
  savePromptTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  savePromptSub: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  savePromptBtn: {
    backgroundColor: COLORS.accentRed,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 8,
  },
  savePromptBtnText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  heroCard: {
    backgroundColor: COLORS.unlockedTile,
    borderRadius: 14,
    padding: 18,
    borderWidth: 1.5,
    borderColor: COLORS.unlockedBorder,
    shadowColor: COLORS.textPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  heroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroInfo: {
    flex: 1,
  },
  greetingText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  heroLevelText: {
    fontSize: 25,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: 1,
    marginTop: 2,
  },
  heroProgressText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.accentRed,
    marginTop: 2,
  },
  heroArt: {
    marginLeft: 10,
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.ghostSlot,
    overflow: 'hidden',
    marginTop: 14,
    marginBottom: 16,
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.hintYellow,
    borderRadius: 4,
  },
  heroActions: {
    flexDirection: 'row',
    gap: 10,
  },
  playBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.hintYellow,
    borderRadius: 10,
    paddingVertical: 13,
  },
  playBtnText: {
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: 0.8,
  },
  stagesBtn: {
    width: 48,
    borderRadius: 10,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.unlockedBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  statBox: {
    flex: 1,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.unlockedBorder,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 2,
  },
  statBoxVal: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  statBoxLbl: {
    fontSize: 9,
    fontWeight: '800',
    color: COLORS.textSecondary,
    letterSpacing: 0.5,
  },
  modesHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 18,
    marginBottom: 10,
  },
  modesHeader: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textSecondary,
    letterSpacing: 0.9,
  },
  totalClearedText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  modesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  modeCard: {
    width: '48%',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 20,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: COLORS.unlockedBorder,
    padding: 13,
    overflow: 'hidden',
    position: 'relative',
  },
  modeTopStrip: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 4,
  },
  modeCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  modeIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeTagPill: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 7,
  },
  modeTagText: {
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  modeTitle: {
    fontSize: 14.5,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  modeTagline: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 2,
    marginBottom: 8,
  },
  modeBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    gap: 6,
  },
  modeSub: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.textSecondary,
  },
  modePlayPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  modePlayText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: COLORS.white,
    letterSpacing: 0.5,
  },
  modeProgressTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: COLORS.ghostSlot,
    overflow: 'hidden',
  },
  modeProgressFill: {
    height: '100%',
    borderRadius: 3,
  },
  spinBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.unlockedTile,
    borderWidth: 1.5,
    borderColor: COLORS.hintYellow,
    borderRadius: 12,
    padding: 12,
    marginTop: 14,
  },
  spinBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  spinIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.hintYellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spinBannerTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.accentRed,
    letterSpacing: 0.8,
  },
  spinBannerSub: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  spinCtaPill: {
    backgroundColor: COLORS.accentRed,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
  },
  spinCtaText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  bonusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.tintRed,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 10,
  },
  bonusBannerText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textPrimary,
    lineHeight: 16,
  },
  achievementsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 8,
  },
  achCard: {
    flex: 1,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.unlockedBorder,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 4,
    opacity: 0.7,
  },
  achCardUnlocked: {
    backgroundColor: COLORS.unlockedTile,
    borderColor: COLORS.hintYellowDark,
    opacity: 1,
  },
  achLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  factCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: COLORS.unlockedTile,
    borderWidth: 1,
    borderColor: COLORS.unlockedBorder,
  },
  factTitle: {
    fontSize: 10,
    fontWeight: '900',
    color: COLORS.accentRed,
    letterSpacing: 0.8,
  },
  factBody: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginTop: 2,
    lineHeight: 17,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.97 }],
  },
});
