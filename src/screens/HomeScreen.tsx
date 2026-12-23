import React, { useEffect, useState, useMemo } from 'react';
import {
  Image,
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
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { AnimatedBackground } from '../components/AnimatedBackground';
import { AdBannerBar } from '../components/AdManager';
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
  darkBg: string;
}

const MODE_CARDS: ModeCardDef[] = [
  { mode: 'matchstick', title: 'Spark Match', tagline: 'Rotate & ignite!', tag: 'CLASSIC', icon: 'flame', accent: '#EF4444', iconBg: '#FFEBEE', darkBg: '#3B0B1B' },
  { mode: 'spark', title: 'Spark Focus', tagline: 'Track the Spark!', tag: 'IQ', icon: 'scan', accent: '#8B5CF6', iconBg: '#F3E8FF', darkBg: '#210E4B' },
  { mode: 'fireleap', title: 'Spark Finder', tagline: 'Find the box!', tag: 'IQ', icon: 'eye', accent: '#F59E0B', iconBg: '#FEF3C7', darkBg: '#381706' },
  { mode: 'sparkjump', title: 'Spark Spotter', tagline: 'Spot odd Spark!', tag: 'BRAIN', icon: 'sparkles', accent: '#10B981', iconBg: '#D1FAE5', darkBg: '#072B1C' },
  { mode: 'sparkpattern', title: 'Spark Pattern', tagline: 'Remember order!', tag: 'MEMORY', icon: 'apps', accent: '#EC4899', iconBg: '#FCE7F3', darkBg: '#3B0A2E' },
  { mode: 'sparkreflex', title: 'Spark Reflex', tagline: 'Catch Sparks!', tag: 'SPEED', icon: 'flash', accent: '#0EA5E9', iconBg: '#E0F2FE', darkBg: '#072244' },
];

const MODE_NAMES: Record<GameMode, string> = {
  matchstick: 'SPARK MATCH',
  spark: 'SPARK FOCUS',
  fireleap: 'SPARK FINDER',
  sparkjump: 'SPARK SPOTTER',
  sparkpattern: 'SPARK PATTERN',
  sparkreflex: 'SPARK REFLEX',
};

const HeroModeArtwork: React.FC<{ mode: GameMode }> = ({ mode }) => {
  if (mode === 'fireleap') {
    return (
      <Svg width={74} height={64} viewBox="0 0 74 64">
        <Rect x={10} y={14} width={36} height={42} rx={6} fill="#9A6B2F" stroke="#5C3A14" strokeWidth={1.6} />
        <Rect x={10} y={42} width={36} height={14} rx={4} fill="#B91C1C" stroke="#450A0A" strokeWidth={1.2} />
        <Circle cx={19} cy={49} r={1.4} fill="#FCA5A5" />
        <Circle cx={28} cy={49} r={1.4} fill="#FCA5A5" />
        <Circle cx={37} cy={49} r={1.4} fill="#FCA5A5" />
        <Rect x={12} y={8} width={32} height={36} rx={5} fill="#F5D08A" stroke="#8A5A1E" strokeWidth={1.5} />
        <Rect x={17} y={13} width={22} height={26} rx={4} fill="#FFFBEB" stroke="#D97706" strokeWidth={1.2} />
        <Path d="M28 17 C31 21, 34 23, 32 28 C31 31, 29.5 32, 28 32 C26.5 32, 25 31, 24 28 C22 23, 25 21, 28 17 Z" fill="#F97316" />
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
        <Path d="M18 16 C21 20, 24 22, 23 27 C22 30, 20 31, 18 31 C16 31, 14 30, 13 27 C12 22, 15 20, 18 16 Z" fill="#F97316" />
        <Ellipse cx={18} cy={32} rx={7.5} ry={6.5} fill="#F59E0B" stroke="#B45309" strokeWidth={1.3} />
        <Circle cx={15.5} cy={31.5} r={1.6} fill="#FFFFFF" />
        <Circle cx={20.5} cy={31.5} r={1.6} fill="#FFFFFF" />
        <Rect x={11.5} y={38} width={13} height={12} rx={5.5} fill="#FDE68A" stroke="#D97706" strokeWidth={1.3} />
        <Path d="M56 16 C59 20, 62 22, 61 27 C60 30, 58 31, 56 31 C54 31, 52 30, 51 27 C50 22, 53 20, 56 16 Z" fill="#F97316" />
        <Ellipse cx={56} cy={32} rx={7.5} ry={6.5} fill="#F59E0B" stroke="#B45309" strokeWidth={1.3} />
        <Circle cx={53.5} cy={31.5} r={1.6} fill="#FFFFFF" />
        <Circle cx={58.5} cy={31.5} r={1.6} fill="#FFFFFF" />
        <Rect x={49.5} y={38} width={13} height={12} rx={5.5} fill="#FDE68A" stroke="#D97706" strokeWidth={1.3} />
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
  if (mode === 'sparkjump') {
    return (
      <Svg width={74} height={64} viewBox="0 0 74 64">
        <Rect x={11} y={7} width={23} height={22} rx={6} fill="#FFFFFF" stroke="#D1FAE5" strokeWidth={1.4} />
        <Rect x={40} y={7} width={23} height={22} rx={6} fill="#FFFFFF" stroke="#D1FAE5" strokeWidth={1.4} />
        <Rect x={11} y={35} width={23} height={22} rx={6} fill="#FFFFFF" stroke="#D1FAE5" strokeWidth={1.4} />
        <Rect x={40} y={35} width={23} height={22} rx={6} fill="#FFFFFF" stroke="#D1FAE5" strokeWidth={1.4} />
        <Circle cx={22.5} cy={18} r={5.5} fill="#EF4444" />
        <Circle cx={22.5} cy={15} r={2.5} fill="#FACC15" />
        <Circle cx={51.5} cy={18} r={5.5} fill="#EF4444" />
        <Circle cx={51.5} cy={15} r={2.5} fill="#FACC15" />
        <Circle cx={22.5} cy={46} r={5.5} fill="#EF4444" />
        <Circle cx={22.5} cy={43} r={2.5} fill="#FACC15" />
        <Circle cx={53} cy={46} r={5.5} fill="#EF4444" />
        <Circle cx={56} cy={42} r={2.8} fill="#10B981" />
      </Svg>
    );
  }
  if (mode === 'sparkpattern') {
    return (
      <Svg width={74} height={64} viewBox="0 0 74 64">
        <Rect x={10} y={8} width={24} height={22} rx={6} fill="#FFF8EE" stroke="#E6D6C1" strokeWidth={1.5} />
        <Rect x={40} y={8} width={24} height={22} rx={6} fill="#F59E0B" stroke="#B45309" strokeWidth={1.5} />
        <Rect x={10} y={34} width={24} height={22} rx={6} fill="#FEF3C7" stroke="#F59E0B" strokeWidth={1.5} />
        <Rect x={40} y={34} width={24} height={22} rx={6} fill="#FFF8EE" stroke="#E6D6C1" strokeWidth={1.5} />
        <Path d="M52 10 C55 13, 57 15, 56 18 C55 20, 53.5 21, 52 21 C50.5 21, 49 20, 48 18 C47 15, 49 13, 52 10 Z" fill="#FFF" />
        <Circle cx={52} cy={24} r={4.5} fill="#DC2626" />
      </Svg>
    );
  }
  if (mode === 'sparkreflex') {
    return (
      <Svg width={74} height={64} viewBox="0 0 74 64">
        <Rect x={8} y={34} width={30} height={22} rx={8} fill="#FFF3D6" stroke="#F59E0B" strokeWidth={1.6} />
        <Rect x={42} y={34} width={24} height={22} rx={8} fill="#DBEAFE" stroke="#3B82F6" strokeWidth={1.6} />
        <Circle cx={54} cy={45} r={6} fill="#3B82F6" />
        <Path d="M23 10 C27 15, 31 18, 30 23 C29 27, 26 29, 23 29 C20 29, 17 27, 16 23 C15 18, 19 15, 23 10 Z" fill="#FF4D00" />
        <Ellipse cx={23} cy={30} rx={8.5} ry={7.5} fill="#E63928" stroke="#9E1B10" strokeWidth={1.4} />
        <Circle cx={20} cy={29.5} r={1.8} fill="#FFF" />
        <Circle cx={26} cy={29.5} r={1.8} fill="#FFF" />
        <Rect x={16} y={37} width={14} height={11} rx={5} fill="#E5B363" stroke="#9A6622" strokeWidth={1.3} />
      </Svg>
    );
  }
  return (
    <Svg width={78} height={64} viewBox="0 0 78 64">
      <Path
        d="M17 47 L38 47 L38 17 L60 17"
        fill="none"
        stroke="#B45309"
        strokeWidth={9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M17 45 L38 45 L38 15 L60 15"
        fill="none"
        stroke="#FBBF24"
        strokeWidth={6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx={17} cy={46} r={9.5} fill="#EF4444" stroke="#FCA5A5" strokeWidth={2} />
      <Circle cx={17} cy={46} r={3.5} fill="#FFFFFF" />
      <Circle cx={60} cy={16} r={10.5} fill="#22C55E" stroke="#BBF7D0" strokeWidth={2} />
      <Circle cx={60} cy={16} r={4} fill="#FFFFFF" />
    </Svg>
  );
};

const CardSparkParticles: React.FC<{ color: string; isDark: boolean }> = ({ color, isDark }) => {
  const op = isDark ? 0.36 : 0.22;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View
        style={{
          position: 'absolute',
          top: 14,
          right: 18,
          width: 7,
          height: 7,
          borderRadius: 1.5,
          backgroundColor: color,
          opacity: op,
          transform: [{ rotate: '45deg' }],
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: 38,
          left: 16,
          width: 5,
          height: 5,
          borderRadius: 2.5,
          backgroundColor: color,
          opacity: op * 0.9,
        }}
      />
      <View
        style={{
          position: 'absolute',
          bottom: 48,
          right: 14,
          width: 6,
          height: 6,
          borderRadius: 1.5,
          backgroundColor: color,
          opacity: op,
          transform: [{ rotate: '45deg' }],
        }}
      />
      <View
        style={{
          position: 'absolute',
          bottom: 22,
          left: '46%',
          width: 4,
          height: 4,
          borderRadius: 2,
          backgroundColor: color,
          opacity: op * 0.85,
        }}
      />
    </View>
  );
};

export const HomeScreen: React.FC<Props> = ({ navigation }) => {
  const { colors: _themeColors, darkModeEnabled } = useGame();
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

  /**
   * Grid width handling:
   * - phones / compact tablets  -> 2 columns
   * - wide tablets (>= 900dp)   -> 3 columns
   * Using explicit percentage widths (instead of `gap` + `space-between`)
   * so the cards never wrap into a single column or leave ragged rows.
   */
  const modeCardWidth = useMemo(() => {
    if (isTabletOrUnfolded && width >= 900) return '31.8%' as const;
    return '48.3%' as const;
  }, [isTabletOrUnfolded, width]);

  const handleContinue = () => {
    if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    playSoundEffect('tap', soundEnabled);
    if (selectedMode === 'matchstick') {
      navigation.navigate('Gameplay', { level: currentLevel, stageId: currentStats.unlockedStage });
    } else if (selectedMode === 'spark') {
      navigation.navigate('SparkPuzzle', { level: currentLevel, stageId: currentStats.unlockedStage });
    } else if (selectedMode === 'fireleap') {
      navigation.navigate('FireLeapPuzzle', { level: currentLevel, stageId: currentStats.unlockedStage });
    } else if (selectedMode === 'sparkjump') {
      navigation.navigate('SparkJumpPuzzle', { level: currentLevel, stageId: currentStats.unlockedStage });
    } else if (selectedMode === 'sparkpattern') {
      navigation.navigate('SparkPatternPuzzle', { level: currentLevel, stageId: currentStats.unlockedStage });
    } else {
      navigation.navigate('SparkReflexPuzzle', { level: currentLevel, stageId: currentStats.unlockedStage });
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

  const heroProgressPct = Math.max(
    6,
    Math.min(100, Math.round((currentStats.completedCount / STAGES_PER_LEVEL) * 100))
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AnimatedBackground />

      {/* ---------- TOP BAR ---------- */}
      <View style={styles.topBar}>
        <View style={styles.brandRow}>
          <Image
            source={require('../../assets/sparkSpot.png')}
            style={styles.brandLogo}
          />
          <View style={styles.brandTextWrap}>
            <Text
              style={styles.brandTitle}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
            >
              SPARK SPOT
            </Text>
            <Text style={[styles.brandSub, { color: darkModeEnabled ? '#C084FC' : '#7C3AED', fontSize: 11.5 }]} numberOfLines={1}>
              STUDIO
            </Text>
          </View>
        </View>

        <View style={styles.walletRow}>
          <View style={styles.walletPill}>
            <Ionicons name="star" size={13} color="#F59E0B" />
            <Text style={styles.walletText} numberOfLines={1}>
              {coins.toLocaleString()}
            </Text>
          </View>
          <View style={[styles.walletPill, styles.walletPillHint]}>
            <Ionicons name="bulb" size={13} color={darkModeEnabled ? '#FACC15' : '#CA8A04'} />
            <Text style={[styles.walletText, { color: darkModeEnabled ? '#FFFFFF' : '#1E103C' }]} numberOfLines={1}>
              {hintsRemaining}
            </Text>
          </View>
        </View>
      </View>

      {/* ---------- SCROLLABLE CONTENT ---------- */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.listContent,
          { paddingHorizontal: pagePadding },
          isTabletOrUnfolded && styles.listContentTablet,
        ]}
        showsVerticalScrollIndicator={false}
        bounces
      >
        {/* Announcement */}
        {remoteConfig.announcementText ? (
          <View style={styles.announcementBanner}>
            <Ionicons name="megaphone" size={15} color="#FFFFFF" />
            <Text style={styles.announcementText} numberOfLines={3}>
              {remoteConfig.announcementText}
            </Text>
          </View>
        ) : null}

        {/* ---------- HERO QUICK PLAY CARD ---------- */}
        <View
          style={[
            styles.heroCard,
            {
              backgroundColor: darkModeEnabled ? '#1B1040' : '#FFFFFF',
              borderColor: darkModeEnabled ? '#A855F7' : '#7C3AED',
              borderBottomColor: darkModeEnabled ? '#581C87' : '#5B21B6',
            },
          ]}
        >
          <View style={styles.heroSheen} />
          <CardSparkParticles color={darkModeEnabled ? '#C084FC' : '#7C3AED'} isDark={darkModeEnabled} />

          <View style={styles.heroSplitRow}>
            <View style={styles.heroLeftCol}>
              <View style={styles.quickPlayBadge}>
                <Ionicons name="flash" size={10} color="#FDE047" />
                <Text style={styles.quickPlayBadgeText}>QUICK PLAY</Text>
              </View>
              <Text
                style={[styles.heroLevelText, { color: darkModeEnabled ? '#FFFFFF' : '#1E103C' }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                {MODE_NAMES[selectedMode]}
              </Text>
              <Text
                style={[styles.heroProgressText, { color: darkModeEnabled ? '#FDE047' : '#6D28D9' }]}
                numberOfLines={1}
              >
                Level {currentLevel} of {TOTAL_LEVELS} • Stage {currentStats.unlockedStage}
              </Text>

              <View
                style={[
                  styles.heroProgressTrack,
                  !darkModeEnabled && { backgroundColor: '#EDE9FE' },
                ]}
              >
                <View style={[styles.heroProgressFill, { width: `${heroProgressPct}%` }]} />
              </View>

              <Pressable
                onPress={handleContinue}
                style={({ pressed }) => [styles.playBtn, pressed && styles.pressed]}
              >
                <Ionicons name="play-circle" size={20} color="#1E1B18" />
                <Text
                  style={styles.playBtnText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.7}
                >
                  PLAY STAGE {currentStats.unlockedStage}!
                </Text>
              </Pressable>
            </View>

            <View style={styles.heroRightCol}>
              <Animated.View style={[styles.heroArtSeamless, heroAnimStyle]}>
                <View
                  style={{
                    position: 'absolute',
                    width: 78,
                    height: 78,
                    borderRadius: 39,
                    backgroundColor: darkModeEnabled ? 'rgba(168,85,247,0.22)' : 'rgba(124,58,237,0.12)',
                  }}
                />
                <HeroModeArtwork mode={selectedMode} />
              </Animated.View>

              <Pressable
                onPress={() => handleOpenMode(selectedMode)}
                style={({ pressed }) => [
                  styles.stagesBtn,
                  !darkModeEnabled && { backgroundColor: '#F3E8FF', borderColor: '#C4B5FD', borderBottomColor: '#A78BFA' },
                  pressed && styles.pressed,
                ]}
                accessibilityLabel="Open stage select"
              >
                <Ionicons name="grid" size={19} color={darkModeEnabled ? '#FFFFFF' : '#6D28D9'} />
              </Pressable>
            </View>
          </View>
        </View>

        {/* ---------- MODES HEADER ---------- */}
        <View style={styles.modesHeaderRow}>
          <Text style={styles.modesHeader} numberOfLines={1}>
            PICK A GAME ({MODE_CARDS.length} FUN GAMES)
          </Text>
          <Text style={styles.totalClearedText} numberOfLines={1}>
            ★ {completedCount} Cleared
          </Text>
        </View>

        {/* ---------- MODES GRID ---------- */}
        <View style={styles.modesGrid}>
          {MODE_CARDS.map((card) => {
            const mData = modes[card.mode];
            const lvlStats = getLevelStats(mData.currentLevel, card.mode);
            const pct = Math.max(
              4,
              Math.min(100, Math.round((lvlStats.completedCount / STAGES_PER_LEVEL) * 100))
            );
            const isSelected = selectedMode === card.mode;

            return (
              <Pressable
                key={card.mode}
                onPress={() => handleOpenMode(card.mode)}
                style={({ pressed }) => [
                  styles.modeCard,
                  {
                    width: modeCardWidth,
                    borderColor: card.accent,
                    backgroundColor: darkModeEnabled ? card.darkBg : '#FFFFFF',
                  },
                  isCoverOrCompact && styles.modeCardCompact,
                  isSelected && styles.modeCardSelected,
                  pressed && styles.pressed,
                ]}
              >
                {/* Spark diamond & dot particles */}
                <CardSparkParticles color={card.accent} isDark={darkModeEnabled} />

                {/* Seamless full-card artwork stage (matches reference UI) */}
                <View
                  style={{
                    width: '100%',
                    height: 82,
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: 4,
                    position: 'relative',
                  }}
                >
                  <View
                    style={[
                      styles.modePreviewGlow,
                      { backgroundColor: `${card.accent}3D`, width: 72, height: 72, borderRadius: 36 },
                    ]}
                  />
                  <HeroModeArtwork mode={card.mode} />

                  <View
                    style={[
                      styles.modeTagChip,
                      {
                        top: 0,
                        left: 0,
                        backgroundColor: `${card.accent}38`,
                        borderColor: card.accent,
                      },
                    ]}
                  >
                    <Text style={[styles.modeTagChipText, { color: darkModeEnabled ? '#FFFFFF' : card.accent }]}>
                      {card.tag}
                    </Text>
                  </View>

                  <View style={[styles.modeLevelPill, { top: 0, right: 0 }]}>
                    <Text style={styles.modeLevelPillText}>
                      LV.{mData.currentLevel}
                    </Text>
                  </View>
                </View>

                {/* Title + tagline */}
                <Text
                  style={[styles.modeTitle, { color: darkModeEnabled ? '#FFFFFF' : '#1E103C' }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                >
                  {card.title}
                </Text>
                <Text style={[styles.modeTagline, { color: darkModeEnabled ? '#D8B4FE' : '#6D28D9' }]} numberOfLines={1}>
                  {card.tagline}
                </Text>

                {/* Progress */}
                <View style={styles.modeProgressTrack}>
                  <View
                    style={[
                      styles.modeProgressFill,
                      { width: `${pct}%`, backgroundColor: card.accent },
                    ]}
                  />
                </View>

                {/* Footer */}
                <View style={styles.modeBottomRow}>
                  <Text
                    style={[styles.modeSub, { color: card.accent }]}
                    numberOfLines={1}
                  >
                    {lvlStats.completedCount}/{STAGES_PER_LEVEL}
                  </Text>
                  <View style={[styles.modePlayPill, { backgroundColor: card.accent }]}>
                    <Ionicons name="play" size={10} color="#FFFFFF" />
                    <Text style={styles.modePlayText}>PLAY!</Text>
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>

        {/* ---------- SPIN BANNER ---------- */}
        <Pressable
          onPress={() => {
            if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            playSoundEffect('tap', soundEnabled);
            setSpinVisible(true);
          }}
          style={({ pressed }) => [styles.spinBanner, pressed && styles.pressed]}
        >
          <View style={styles.spinBannerLeft}>
            <View style={styles.spinIconCircle}>
              <Ionicons name="aperture" size={21} color="#1E1B18" />
            </View>
            <View style={styles.spinTextWrap}>
              <Text style={styles.spinBannerTitle} numberOfLines={1}>
                LUCKY SPIN WHEEL
              </Text>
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

        {/* Bottom breathing space so the ad banner never covers content */}
        <View style={styles.bottomSpacer} />
      </ScrollView>

      <AdBannerBar />

      <SpinWheelModal visible={spinVisible} onClose={() => setSpinVisible(false)} />
    </SafeAreaView>
  );
};

const makeStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: COLORS.background,
    },

    /* ---------- TOP BAR ---------- */
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: COLORS.unlockedBorder,
      backgroundColor: COLORS.background,
      gap: 10,
    },
    brandRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
      flex: 1,
      minWidth: 0,
    },
    brandLogo: {
      width: 36,
      height: 36,
      borderRadius: 11,
    },
    brandTextWrap: {
      flex: 1,
      minWidth: 0,
    },
    brandSub: {
      fontSize: 10,
      fontWeight: '900',
      color: '#C084FC',
      letterSpacing: 1.4,
    },
    brandTitle: {
      fontSize: 17,
      fontWeight: '900',
      color: COLORS.textPrimary,
      letterSpacing: 0.8,
      marginTop: 1,
    },
    walletRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      flexShrink: 0,
    },
    walletPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: COLORS.cardBackground,
      borderWidth: 1,
      borderColor: COLORS.unlockedBorder,
      borderBottomWidth: 3,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 16,
      minWidth: 54,
      justifyContent: 'center',
    },
    walletPillHint: {
      backgroundColor: COLORS.tintPurple,
      borderColor: '#A16207',
    },
    walletText: {
      fontSize: 12.5,
      fontWeight: '800',
      color: COLORS.textPrimary,
    },

    /* ---------- SCROLL ---------- */
    scroll: {
      flex: 1,
    },
    listContent: {
      paddingTop: 14,
      paddingBottom: 24,
    },
    listContentTablet: {
      maxWidth: 820,
      width: '100%',
      alignSelf: 'center',
    },
    bottomSpacer: {
      height: 24,
    },

    /* ---------- ANNOUNCEMENT ---------- */
    announcementBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: COLORS.accentRed,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      marginBottom: 12,
    },
    announcementText: {
      flex: 1,
      color: '#FFFFFF',
      fontSize: 12,
      fontWeight: '800',
      lineHeight: 17,
    },

    /* ---------- HERO CARD ---------- */
    heroCard: {
      backgroundColor: '#1B0E3F',
      borderRadius: 24,
      borderWidth: 1.5,
      borderBottomWidth: 6,
      borderColor: '#7C3AED',
      paddingHorizontal: 16,
      paddingTop: 14,
      paddingBottom: 14,
      overflow: 'hidden',
      shadowColor: '#7C3AED',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.3,
      shadowRadius: 14,
      elevation: 8,
    },
    heroSheen: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: 3,
      backgroundColor: 'rgba(192,132,252,0.35)',
    },
    heroSplitRow: {
      flexDirection: 'row',
      alignItems: 'stretch',
      justifyContent: 'space-between',
      gap: 12,
    },
    heroLeftCol: {
      flex: 1,
      minWidth: 0,
      justifyContent: 'space-between',
    },
    heroRightCol: {
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      gap: 10,
    },
    quickPlayBadge: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: '#F43F5E',
      paddingHorizontal: 10,
      paddingVertical: 3.5,
      borderRadius: 999,
      marginBottom: 6,
    },
    quickPlayBadgeText: {
      fontSize: 9.5,
      fontWeight: '900',
      color: '#FFFFFF',
      letterSpacing: 0.9,
    },
    heroLevelText: {
      fontSize: 21,
      fontWeight: '900',
      color: '#FFFFFF',
      letterSpacing: 0.6,
    },
    heroProgressText: {
      fontSize: 12,
      fontWeight: '700',
      color: '#FDE047',
      marginTop: 2,
    },
    heroArtSeamless: {
      width: 92,
      height: 82,
      alignItems: 'center',
      justifyContent: 'center',
    },
    heroProgressTrack: {
      height: 8,
      borderRadius: 4,
      backgroundColor: 'rgba(255,255,255,0.16)',
      overflow: 'hidden',
      marginTop: 10,
      marginBottom: 12,
    },
    heroProgressFill: {
      height: '100%',
      backgroundColor: '#FACC15',
      borderRadius: 4,
    },
    playBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      backgroundColor: '#FACC15',
      borderRadius: 15,
      borderWidth: 1.5,
      borderColor: '#CA8A04',
      borderBottomWidth: 5,
      borderBottomColor: '#A16207',
      paddingVertical: 11,
      paddingHorizontal: 12,
    },
    playBtnText: {
      fontSize: 13.5,
      fontWeight: '900',
      color: '#1E1B18',
      letterSpacing: 0.5,
      flexShrink: 1,
    },
    stagesBtn: {
      width: 54,
      height: 50,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'rgba(255,255,255,0.12)',
      borderWidth: 1.5,
      borderColor: 'rgba(255,255,255,0.22)',
      borderBottomWidth: 5,
      borderBottomColor: 'rgba(0,0,0,0.45)',
    },

    /* ---------- MODES HEADER ---------- */
    modesHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 20,
      marginBottom: 12,
      gap: 10,
    },
    modesHeader: {
      fontSize: 11.5,
      fontWeight: '900',
      color: COLORS.textPrimary,
      letterSpacing: 0.9,
      flexShrink: 1,
    },
    totalClearedText: {
      fontSize: 11,
      fontWeight: '800',
      color: COLORS.textPrimary,
      backgroundColor: COLORS.cardBackground,
      borderWidth: 1,
      borderColor: COLORS.unlockedBorder,
      paddingHorizontal: 9,
      paddingVertical: 3,
      borderRadius: 12,
      overflow: 'hidden',
      flexShrink: 0,
    },

    /* ---------- MODES GRID ---------- */
    modesGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      alignItems: 'stretch',
    },
    modeCard: {
      backgroundColor: '#181036',
      borderRadius: 22,
      borderWidth: 1.5,
      borderBottomWidth: 6,
      padding: 10,
      marginBottom: 12,
      overflow: 'hidden',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.25,
      shadowRadius: 8,
      elevation: 5,
    },
    modeCardCompact: {
      padding: 6,
      borderRadius: 16,
    },
    modeCardSelected: {
      transform: [{ scale: 1.015 }],
    },
    modePreview: {
      width: '100%',
      height: 66,
      borderRadius: 13,
      backgroundColor: 'rgba(10, 5, 24, 0.52)',
      borderWidth: 1,
      borderBottomWidth: 3,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 9,
      overflow: 'hidden',
    },
    modePreviewGlow: {
      position: 'absolute',
      width: 70,
      height: 70,
      borderRadius: 35,
    },
    modeTagChip: {
      position: 'absolute',
      top: 6,
      left: 6,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 7,
      borderWidth: 1,
    },
    modeTagChipText: {
      fontSize: 8,
      fontWeight: '900',
      color: '#FFFFFF',
      letterSpacing: 0.6,
    },
    modeLevelPill: {
      position: 'absolute',
      top: 6,
      right: 6,
      backgroundColor: '#FACC15',
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 7,
    },
    modeLevelPillText: {
      fontSize: 8.5,
      fontWeight: '900',
      color: '#1E1B18',
      letterSpacing: 0.4,
    },
    modeTitle: {
      fontSize: 14,
      fontWeight: '900',
      color: '#FFFFFF',
      paddingHorizontal: 3,
    },
    modeTagline: {
      fontSize: 10.5,
      fontWeight: '600',
      color: 'rgba(255,255,255,0.72)',
      paddingHorizontal: 3,
      marginTop: 2,
      marginBottom: 8,
    },
    modeProgressTrack: {
      height: 5,
      borderRadius: 3,
      backgroundColor: 'rgba(255,255,255,0.14)',
      overflow: 'hidden',
      marginHorizontal: 3,
    },
    modeProgressFill: {
      height: '100%',
      borderRadius: 3,
    },
    modeBottomRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 9,
      paddingHorizontal: 3,
      gap: 6,
    },
    modeSub: {
      fontSize: 10.5,
      fontWeight: '800',
      flexShrink: 1,
    },
    modePlayPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
      borderBottomWidth: 3.5,
      borderBottomColor: 'rgba(0,0,0,0.35)',
    },
    modePlayText: {
      fontSize: 9,
      fontWeight: '900',
      color: '#FFFFFF',
      letterSpacing: 0.5,
    },

    /* ---------- SPIN BANNER ---------- */
    spinBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      backgroundColor: COLORS.unlockedTile,
      borderWidth: 2,
      borderBottomWidth: 5,
      borderColor: COLORS.hintYellow,
      borderRadius: 20,
      padding: 12,
      marginTop: 8,
    },
    spinBannerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      flex: 1,
      minWidth: 0,
    },
    spinIconCircle: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: COLORS.hintYellow,
      alignItems: 'center',
      justifyContent: 'center',
    },
    spinTextWrap: {
      flex: 1,
      minWidth: 0,
    },
    spinBannerTitle: {
      fontSize: 13.5,
      fontWeight: '900',
      color: COLORS.accentRed,
      letterSpacing: 0.7,
    },
    spinBannerSub: {
      fontSize: 11,
      fontWeight: '600',
      color: COLORS.textSecondary,
      marginTop: 1,
      lineHeight: 15,
    },
    spinCtaPill: {
      backgroundColor: COLORS.accentRed,
      paddingHorizontal: 13,
      paddingVertical: 8,
      borderRadius: 10,
      flexShrink: 0,
    },
    spinCtaText: {
      color: '#FFFFFF',
      fontSize: 11.5,
      fontWeight: '900',
      letterSpacing: 0.8,
    },

    /* ---------- SHARED ---------- */
    pressed: {
      opacity: 0.9,
      transform: [{ scale: 0.97 }],
    },
  });