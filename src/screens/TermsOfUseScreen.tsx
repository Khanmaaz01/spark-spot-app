import React, { useMemo } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedBackground } from '../components/AnimatedBackground';
import { ThemeColors } from '../theme';
import { useGame } from '../context/GameContext';
import { RootStackParamList } from '../types/puzzle';

type Props = NativeStackScreenProps<RootStackParamList, 'TermsOfUse'>;

export const TermsOfUseScreen: React.FC<Props> = ({ navigation }) => {
  const { colors: _themeColors } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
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
          <Text style={styles.title}>TERMS OF USE</Text>
          <Text style={styles.subTitle}>MATCHSTICK MIND PUZZLE</Text>
        </View>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.metaCard}>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Effective Date:</Text>
            <Text style={styles.metaVal}>December 8, 2026</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>App Name:</Text>
            <Text style={styles.metaVal}>MatchStick Mind Puzzle</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Developer:</Text>
            <Text style={styles.metaVal}>MatchStick Mind Puzzle Studio</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Contact Email:</Text>
            <Pressable onPress={() => Linking.openURL('mailto:matchstickmindpuzzle@gmail.com')}>
              <Text style={styles.linkText}>matchstickmindpuzzle@gmail.com</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeading}>1. Acceptance of Terms</Text>
          <Text style={styles.bodyText}>
            By downloading, installing, or playing MatchStick Mind Puzzle (&quot;the Game&quot;), you
            agree to be bound by these Terms of Use and our Privacy Policy. If you do not agree,
            please discontinue use and uninstall the Game.
          </Text>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeading}>2. License to Use</Text>
          <Text style={styles.bodyText}>
            We grant you a personal, non-exclusive, non-transferable, revocable license to install
            and play the Game on your personal device for entertainment purposes only. You agree not
            to:
          </Text>
          <Text style={styles.bulletText}>
            • Reverse-engineer, decompile, modify, or extract source code, puzzles, audio, or
            graphics from the Game.
          </Text>
          <Text style={styles.bulletText}>
            • Use cheats, automation tools, bots, or exploits to manipulate gameplay, hints, stars,
            or ad rewards.
          </Text>
          <Text style={styles.bulletText}>
            • Redistribute, sell, or commercially exploit any part of the Game without prior
            written permission.
          </Text>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeading}>3. Purchases, Virtual Items &amp; Ads</Text>
          <Text style={styles.bodyText}>
            The Game is supported by advertisements and offers optional in-app purchases (such as
            visual themes, hint packs, game boosts, and Ad-Free removal) processed exclusively
            through Google Play Billing, as well as optional rewarded ads.
          </Text>
          <Text style={styles.bulletText}>
            • Virtual stars, hints, Spin &amp; Win rewards, and stage progress have no real-world
            monetary value and cannot be exchanged or redeemed for cash.
          </Text>
          <Text style={styles.bulletText}>
            • Refunds and billing disputes are governed by Google Play Store policies and mandatory
            consumer protection laws.
          </Text>
          <Text style={styles.bulletText}>
            • We reserve the right to update puzzle difficulty, star rewards, hint costs, or game
            features at any time.
          </Text>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeading}>4. Intellectual Property</Text>
          <Text style={styles.bodyText}>
            All puzzle designs, matchstick graphics, animations, sound effects, UI layouts, and code
            in MatchStick Mind Puzzle are the intellectual property of MatchStick Mind Puzzle Studio
            or its licensors and are protected by applicable copyright and intellectual property laws.
          </Text>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeading}>5. Disclaimer of Warranties</Text>
          <Text style={styles.bodyText}>
            The Game is provided on an &quot;AS IS&quot; and &quot;AS AVAILABLE&quot; basis without
            warranties of any kind, express or implied. We do not guarantee that the Game will always
            be uninterrupted, error-free, or compatible with every device model or OS version.
          </Text>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeading}>6. Limitation of Liability</Text>
          <Text style={styles.bodyText}>
            To the maximum extent permitted by applicable law, MatchStick Mind Puzzle Studio shall
            not be liable for any indirect, incidental, special, or consequential damages arising
            from your use of the Game, including loss of local game progress due to device resets,
            storage clearing, or app uninstallation.
          </Text>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeading}>7. Contact Information</Text>
          <Text style={styles.bodyText}>
            If you have questions regarding these Terms of Use, please contact us at
            matchstickmindpuzzle@gmail.com.
          </Text>
        </View>

        <View style={styles.actionsStack}>
          <Pressable
            onPress={() =>
              Linking.openURL(
                'https://khanmaaz01.github.io/matchstickmindpuzzle/terms-and-conditions.html'
              )
            }
            style={({ pressed }) => [styles.actionBtn, styles.actionBtnPrimary, pressed && styles.pressed]}
          >
            <Ionicons name="open-outline" size={18} color={_themeColors.textPrimary} />
            <Text style={styles.actionBtnText} numberOfLines={1} adjustsFontSizeToFit>
              OPEN ONLINE TERMS &amp; CONDITIONS
            </Text>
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
            <Text style={styles.actionBtnText}>PRIVACY CHOICES</Text>
          </Pressable>
        </View>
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
  title: { fontSize: 17, fontWeight: '900', color: '#D97706', letterSpacing: 1 },
  subTitle: { fontSize: 10, fontWeight: '800', color: COLORS.textSecondary, marginTop: 2, letterSpacing: 0.8 },
  scrollContent: { padding: 16, paddingBottom: 36, gap: 12 },
  metaCard: {
    backgroundColor: COLORS.unlockedTile,
    borderRadius: 20,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: '#F59E0B',
    padding: 14,
    gap: 6,
  },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  metaLabel: { fontSize: 12.5, fontWeight: '900', color: COLORS.textPrimary },
  metaVal: { fontSize: 12.5, fontWeight: '600', color: COLORS.textSecondary },
  linkText: { fontSize: 12.5, fontWeight: '800', color: COLORS.accentRed, textDecorationLine: 'underline' },
  sectionCard: {
    backgroundColor: COLORS.unlockedTile,
    borderRadius: 20,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: '#3B82F6',
    padding: 16,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '900',
    color: '#2563EB',
    marginBottom: 8,
  },
  bodyText: {
    fontSize: 13,
    lineHeight: 20,
    fontWeight: '500',
    color: COLORS.textPrimary,
  },
  bulletText: {
    fontSize: 12.5,
    lineHeight: 19,
    fontWeight: '500',
    color: COLORS.textSecondary,
    marginTop: 6,
    paddingLeft: 4,
  },
  actionsStack: { gap: 10, marginTop: 6 },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: '#10B981',
  },
  actionBtnPrimary: {
    backgroundColor: COLORS.hintYellow,
    borderColor: '#F59E0B',
  },
  actionBtnText: {
    fontSize: 13,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: 0.7,
    textAlign: 'center',
    flexShrink: 1,
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
});
