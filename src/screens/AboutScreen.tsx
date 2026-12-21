import React, { useState, useMemo } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import appConfig from '../../app.json';
import { AnimatedBackground } from '../components/AnimatedBackground';
import { ThemeColors } from '../theme';
import { useGame } from '../context/GameContext';
import { RootStackParamList } from '../types/puzzle';
import { getApiBaseUrl } from '../utils/apiConfig';

type Props = NativeStackScreenProps<RootStackParamList, 'About'>;

const APP_NAME = appConfig.expo.name ?? 'MatchStick Mind Puzzle';
const APP_VERSION = appConfig.expo.version ?? '1.0.0';
const BUILD_CODE = appConfig.expo.android?.versionCode ?? 1;
const ANDROID_PACKAGE = appConfig.expo.android?.package ?? 'com.matchstickmindpuzzle.app';
const STUDIO_NAME = 'MatchStick Mind Puzzle Studio';
const SUPPORT_EMAIL = 'matchstickmindpuzzle@gmail.com';

function compareSemver(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

const GAME_MODES_SUMMARY = [
  { icon: 'flame' as const, name: 'Matchstick', desc: 'Equations & geometric stick puzzles' },
  { icon: 'color-filter' as const, name: 'Color Sort', desc: 'Tap & pour matching colored water into tubes' },
  { icon: 'help-buoy' as const, name: 'Riddle Quest', desc: 'Lateral thinking & word mysteries' },
  { icon: 'apps' as const, name: 'Block 8×8', desc: 'Tactical spatial grid clearing' },
  { icon: 'albums' as const, name: 'Memory Match', desc: 'Pairs & triplet recall challenges' },
  { icon: 'text' as const, name: 'Word Scramble', desc: 'Clue-based anagram puzzles' },
  { icon: 'git-commit' as const, name: 'Color Flow', desc: 'Connect matching colored dots with glowing pipes — fun for all ages' },
  { icon: 'extension-puzzle' as const, name: 'Jigsaw Fit', desc: 'SVG picture scenes & progressive grids' },
];

export const AboutScreen: React.FC<Props> = ({ navigation }) => {
  const { colors: _themeColors } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<{
    kind: 'idle' | 'latest' | 'available' | 'offline';
    message: string;
    latestVersion?: string;
  }>({ kind: 'idle', message: '' });

  const handleOpenStore = () => {
    const playWebUrl = `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`;
    if (Platform.OS === 'android') {
      Linking.openURL(`market://details?id=${ANDROID_PACKAGE}`).catch(() => {
        Linking.openURL(playWebUrl).catch(() => {});
      });
    } else {
      Linking.openURL(playWebUrl).catch(() => {});
    }
  };

  const handleCheckForUpdates = async () => {
    if (checkingUpdate) return;
    setCheckingUpdate(true);
    try {
      const apiBase = getApiBaseUrl();
      if (apiBase) {
        const res = await fetch(`${apiBase}/app-config`);
        const data = (await res.json()) as {
          ok?: boolean;
          config?: { latestVersion?: string; androidVersion?: string; iosVersion?: string };
        };
        const remoteVer =
          Platform.OS === 'ios'
            ? data.config?.iosVersion || data.config?.latestVersion
            : data.config?.androidVersion || data.config?.latestVersion;
        if (remoteVer && compareSemver(remoteVer, APP_VERSION) > 0) {
          setUpdateStatus({
            kind: 'available',
            latestVersion: remoteVer,
            message: `New version v${remoteVer} is available on the store!`,
          });
          return;
        }
        setUpdateStatus({
          kind: 'latest',
          message: `You are on the latest version (v${APP_VERSION} • Build ${BUILD_CODE}).`,
        });
        return;
      }

      setUpdateStatus({
        kind: 'latest',
        message: `You are on v${APP_VERSION} (Build ${BUILD_CODE}). Check the store for any new releases.`,
      });
    } catch {
      setUpdateStatus({
        kind: 'offline',
        message: `Could not reach update server. Installed version: v${APP_VERSION} (Build ${BUILD_CODE}).`,
      });
    } finally {
      setCheckingUpdate(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <AnimatedBackground />

      <View style={styles.header}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
          accessibilityLabel="Go back"
        >
          <Ionicons name="chevron-back" size={22} color={_themeColors.textPrimary} />
        </Pressable>
        <View style={styles.titleBlock}>
          <Text style={styles.title}>ABOUT</Text>
          <Text style={styles.subTitle}>MATCHSTICK MIND PUZZLE</Text>
        </View>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* App Logo & Version Hero */}
        <View style={styles.heroCard}>
          <View style={styles.logoFrame}>
            <Image
              source={require('../../assets/logo.png')}
              style={styles.logoImg}
              resizeMode="contain"
            />
          </View>
          <Text style={styles.appName}>{APP_NAME}</Text>
          <Text style={styles.studioName}>by {STUDIO_NAME}</Text>

          <View style={styles.versionRow}>
            <View style={styles.versionPill}>
              <Text style={styles.versionPillText}>Version {APP_VERSION}</Text>
            </View>
            <View style={styles.buildPill}>
              <Text style={styles.buildPillText}>Build {BUILD_CODE}</Text>
            </View>
          </View>

          <Text style={styles.heroDesc}>
            A brain-training collection of 8 unique puzzle modes designed to sharpen logic, math,
            vocabulary, memory, and spatial reasoning across 100 progressive levels.
          </Text>
        </View>

        {/* Check for Updates */}
        <View style={styles.card}>
          <Text style={styles.sectionHeading}>APP UPDATES</Text>
          <Text style={styles.updateIntro}>
            Installed: v{APP_VERSION} (Build {BUILD_CODE})
          </Text>

          <Pressable
            disabled={checkingUpdate}
            onPress={handleCheckForUpdates}
            style={({ pressed }) => [
              styles.updateBtn,
              checkingUpdate && { opacity: 0.7 },
              pressed && !checkingUpdate && styles.pressed,
            ]}
          >
            {checkingUpdate ? (
              <ActivityIndicator size="small" color={_themeColors.textPrimary} />
            ) : (
              <Ionicons name="cloud-download-outline" size={18} color={_themeColors.textPrimary} />
            )}
            <Text style={styles.actionBtnText}>
              {checkingUpdate ? 'CHECKING FOR UPDATES...' : 'CHECK FOR UPDATES'}
            </Text>
          </Pressable>

          {updateStatus.kind !== 'idle' && (
            <View
              style={[
                styles.updateResultBox,
                updateStatus.kind === 'available' && styles.updateAvailableBox,
              ]}
            >
              <Ionicons
                name={
                  updateStatus.kind === 'available'
                    ? 'sparkles'
                    : updateStatus.kind === 'latest'
                      ? 'checkmark-circle'
                      : 'information-circle'
                }
                size={18}
                color={updateStatus.kind === 'available' ? _themeColors.accentRed : '#2E7D32'}
              />
              <Text style={styles.updateResultText}>{updateStatus.message}</Text>
            </View>
          )}

          {(updateStatus.kind === 'available' || updateStatus.kind === 'offline') && (
            <Pressable
              onPress={handleOpenStore}
              style={({ pressed }) => [styles.storeLinkBtn, pressed && styles.pressed]}
            >
              <Ionicons name="open-outline" size={16} color={_themeColors.white} />
              <Text style={styles.storeLinkText}>OPEN STORE PAGE</Text>
            </Pressable>
          )}
        </View>

        {/* Studio & App Info */}
        <View style={styles.card}>
          <Text style={styles.sectionHeading}>APP &amp; STUDIO INFO</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>App Name</Text>
            <Text style={styles.infoValue}>{APP_NAME}</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Developer / Studio</Text>
            <Text style={styles.infoValue}>{STUDIO_NAME}</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Version</Text>
            <Text style={styles.infoValue}>
              {APP_VERSION} ({BUILD_CODE})
            </Text>
          </View>
          <View style={styles.divider} />
          <Pressable
            onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}
            style={styles.infoRow}
          >
            <Text style={styles.infoLabel}>Support Email</Text>
            <Text style={styles.linkValue}>{SUPPORT_EMAIL}</Text>
          </Pressable>
        </View>

        {/* Included Puzzle Modes */}
        <View style={styles.card}>
          <Text style={styles.sectionHeading}>8 BRAIN-TRAINING MODES</Text>
          {GAME_MODES_SUMMARY.map((m, idx) => (
            <React.Fragment key={m.name}>
              {idx > 0 && <View style={styles.divider} />}
              <View style={styles.modeRow}>
                <View style={styles.modeIconWrap}>
                  <Ionicons name={m.icon} size={17} color={_themeColors.accentRed} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modeTitle}>{m.name}</Text>
                  <Text style={styles.modeDesc}>{m.desc}</Text>
                </View>
              </View>
            </React.Fragment>
          ))}
        </View>

        {/* Legal & Privacy Links */}
        <View style={styles.actionsStack}>
          <Pressable
            onPress={() => navigation.navigate('TermsOfUse')}
            style={({ pressed }) => [styles.actionBtn, styles.actionBtnPrimary, pressed && styles.pressed]}
          >
            <Ionicons name="document-text-outline" size={18} color={_themeColors.textPrimary} />
            <Text style={styles.actionBtnText}>READ TERMS &amp; CONDITIONS</Text>
          </Pressable>

          <Pressable
            onPress={() => navigation.navigate('PrivacyPolicy')}
            style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}
          >
            <Ionicons name="shield-checkmark-outline" size={18} color={_themeColors.textPrimary} />
            <Text style={styles.actionBtnText}>READ PRIVACY POLICY</Text>
          </Pressable>

          <Pressable
            onPress={() => navigation.navigate('PrivacyChoices')}
            style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}
          >
            <Ionicons name="options-outline" size={18} color={_themeColors.textPrimary} />
            <Text style={styles.actionBtnText}>MANAGE PRIVACY CHOICES</Text>
          </Pressable>
        </View>

        <Text style={styles.copyrightText}>
          © 2026 {STUDIO_NAME}. All rights reserved.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
};

const makeStyles = (COLORS: ThemeColors) => StyleSheet.create({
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
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.unlockedBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: { alignItems: 'center', flex: 1 },
  title: { fontSize: 17, fontWeight: '900', color: COLORS.accentRed, letterSpacing: 1 },
  subTitle: { fontSize: 10, fontWeight: '800', color: COLORS.textSecondary, marginTop: 2, letterSpacing: 0.8 },
  scrollContent: { padding: 16, paddingBottom: 36, gap: 14 },
  heroCard: {
    backgroundColor: COLORS.unlockedTile,
    borderRadius: 22,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: COLORS.hintYellowDark,
    padding: 20,
    alignItems: 'center',
  },
  logoFrame: {
    width: 96,
    height: 96,
    borderRadius: 24,
    backgroundColor: COLORS.background,
    borderWidth: 2,
    borderColor: COLORS.unlockedBorder,
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  logoImg: { width: '100%', height: '100%' },
  appName: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  studioName: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginTop: 3,
  },
  versionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    marginBottom: 12,
  },
  versionPill: {
    backgroundColor: COLORS.tintYellow,
    borderWidth: 1,
    borderColor: COLORS.hintYellowDark,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  versionPillText: { fontSize: 11.5, fontWeight: '900', color: '#8A5600' },
  buildPill: {
    backgroundColor: COLORS.tintRed,
    borderWidth: 1,
    borderColor: '#F5C2BE',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  buildPillText: { fontSize: 11.5, fontWeight: '900', color: COLORS.accentRed },
  heroDesc: {
    fontSize: 12.5,
    lineHeight: 19,
    fontWeight: '500',
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  card: {
    backgroundColor: COLORS.unlockedTile,
    borderRadius: 22,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: '#0EA5E9',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  sectionHeading: {
    fontSize: 11.5,
    fontWeight: '900',
    color: '#0284C7',
    letterSpacing: 1.1,
    marginBottom: 8,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 9,
    gap: 12,
  },
  infoLabel: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary },
  infoValue: { fontSize: 13, fontWeight: '800', color: COLORS.textPrimary, textAlign: 'right', flexShrink: 1 },
  linkValue: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.accentRed,
    textDecorationLine: 'underline',
    textAlign: 'right',
    flexShrink: 1,
  },
  divider: { height: 1, backgroundColor: COLORS.unlockedBorder },
  modeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  modeIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.tintRed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeTitle: { fontSize: 13.5, fontWeight: '800', color: COLORS.textPrimary },
  modeDesc: { fontSize: 11.5, fontWeight: '500', color: COLORS.textSecondary, marginTop: 1 },
  updateIntro: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 10,
  },
  updateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: COLORS.hintYellow,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    borderColor: COLORS.hintYellowDark,
  },
  updateResultBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    padding: 10,
    borderRadius: 12,
    backgroundColor: COLORS.tintGreen,
    borderWidth: 1,
    borderColor: '#A5D6A7',
  },
  updateAvailableBox: {
    backgroundColor: COLORS.tintRed,
    borderColor: '#F5C2BE',
  },
  updateResultText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
    lineHeight: 17,
  },
  storeLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: COLORS.accentRed,
  },
  storeLinkText: {
    fontSize: 12.5,
    fontWeight: '900',
    color: COLORS.white,
    letterSpacing: 0.7,
  },
  actionsStack: { gap: 10 },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    borderColor: COLORS.unlockedBorder,
  },
  actionBtnPrimary: {
    backgroundColor: COLORS.hintYellow,
    borderColor: COLORS.hintYellowDark,
  },
  actionBtnText: { fontSize: 13, fontWeight: '900', color: COLORS.textPrimary, letterSpacing: 0.7 },
  copyrightText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 4,
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
});
