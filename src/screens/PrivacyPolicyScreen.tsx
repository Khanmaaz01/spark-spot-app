import React, { useMemo } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedBackground } from '../components/AnimatedBackground';
import { ThemeColors } from '../theme';
import { useGame } from '../context/GameContext';
import { RootStackParamList } from '../types/puzzle';

type Props = NativeStackScreenProps<RootStackParamList, 'PrivacyPolicy'>;

export const PrivacyPolicyScreen: React.FC<Props> = ({ navigation }) => {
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
          <Text style={styles.title}>PRIVACY POLICY</Text>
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
          <Text style={styles.sectionHeading}>1. Overview</Text>
          <Text style={styles.bodyText}>
            MatchStick Mind Puzzle Studio (&quot;we,&quot; &quot;our,&quot; or &quot;us&quot;) built
            MatchStick Mind Puzzle as a commercial, ad-supported puzzle game. This Privacy Policy
            explains how information is collected, used, and shared when you use our mobile
            application on Android, iOS, or web.
          </Text>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeading}>2. Information We Collect &amp; Share</Text>
          <Text style={styles.bodyText}>
            You can play MatchStick Mind Puzzle without creating an account. Your puzzle progress,
            unlocked levels, stars, hints, and preferences are stored locally on your device. If you
            voluntarily register or sign in to sync your leaderboard profile, we collect and store
            the profile details you submit (such as name, email address, optional phone number,
            optional age, and gameplay stats) on our server. In-app purchases are processed
            exclusively by Google Play Billing; we do not receive or store your payment card details.
          </Text>
          <Text style={[styles.bodyText, { marginTop: 10 }]}>
            In addition, our third-party advertising and platform SDKs may automatically process the
            following data categories to serve ads, prevent fraud, and monitor stability:
          </Text>
          <Text style={styles.bulletText}>
            • Advertising &amp; Device Identifiers: Android Advertising ID (AAID), Apple IDFA (only
            if authorized via App Tracking Transparency), and App Set ID.
          </Text>
          <Text style={styles.bulletText}>
            • Approximate Location: Coarse region derived from your IP address to serve
            region-appropriate ads and comply with local consent laws.
          </Text>
          <Text style={styles.bulletText}>
            • App Activity &amp; Interactions: App launches, stage completions, ad impressions, and
            ad clicks.
          </Text>
          <Text style={styles.bulletText}>
            • Diagnostics &amp; Performance: Crash logs, launch performance, hang rates, and device
            hardware/OS version.
          </Text>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeading}>3. Third-Party Service Providers</Text>
          <Text style={styles.bodyText}>
            We partner with trusted third-party providers that process data under their own privacy
            policies:
          </Text>
          <Text style={styles.bulletText}>
            • Google AdMob &amp; Google User Messaging Platform (UMP): Used to display banner,
            interstitial, and rewarded video advertisements and to manage user consent.
          </Text>
          <Text style={styles.bulletText}>
            • Google Play Services / Google Play Billing / Apple App Store Services: Used for app
            distribution, in-app purchases, crash diagnostics, and platform integrity.
          </Text>
          <Pressable
            onPress={() => Linking.openURL('https://policies.google.com/technologies/partner-sites')}
            style={styles.inlineLinkBtn}
          >
            <Ionicons name="open-outline" size={15} color={_themeColors.accentRed} />
            <Text style={styles.inlineLinkText}>
              How Google uses information from sites or apps
            </Text>
          </Pressable>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeading}>4. User Consent &amp; Privacy Choices</Text>
          <Text style={styles.bodyText}>
            Where required by applicable laws (such as GDPR in the EEA/UK, US state privacy laws,
            or Apple App Tracking Transparency), MatchStick Mind Puzzle asks for your consent before
            loading personalized ads:
          </Text>
          <Text style={styles.bulletText}>
            • You can choose between Personalized Ads and Non-Personalized Ads at any time.
          </Text>
          <Text style={styles.bulletText}>
            • You can update or withdraw consent inside the app via Settings → Privacy Choices, or
            reset/limit your Advertising ID in your Android or iOS device settings.
          </Text>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeading}>5. Data Security &amp; Retention</Text>
          <Text style={styles.bodyText}>
            All network communications between the app, our optional sync server, and third-party
            SDKs are encrypted in transit using HTTPS/TLS. Local gameplay data remains on your
            device until you reset progress in Settings, clear app storage, or uninstall the app.
          </Text>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeading}>6. Children&apos;s Privacy</Text>
          <Text style={styles.bodyText}>
            MatchStick Mind Puzzle is intended for a general audience and is not directed to children
            under the age of 13 (or the applicable age of digital consent in your jurisdiction). We
            do not knowingly collect personal information from children. If you believe a child has
            provided personal data, please contact matchstickmindpuzzle@gmail.com so we can promptly
            remove it.
          </Text>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeading}>7. Your Privacy Rights &amp; Data Deletion</Text>
          <Text style={styles.bodyText}>
            Depending on your location, you may have the right to access, restrict, or request
            deletion of data linked to your account or device identifier:
          </Text>
          <Text style={styles.bulletText}>
            • Delete local data anytime by clearing app storage in device settings or uninstalling
            the app.
          </Text>
          <Text style={styles.bulletText}>
            • Delete your synced account anytime in-app via Settings → Profile → Delete Account.
          </Text>
          <Text style={styles.bulletText}>
            • Request web/email account deletion at matchstickmindpuzzle@gmail.com or via our
            online support page.
          </Text>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeading}>8. Changes to This Policy</Text>
          <Text style={styles.bodyText}>
            We may update this Privacy Policy from time to time. Any updates will be published on
            this screen with a revised Effective Date.
          </Text>
        </View>

        <View style={styles.actionsStack}>
          <Pressable
            onPress={() =>
              Linking.openURL('https://khanmaaz01.github.io/matchstickmindpuzzle/privacy-policy.html')
            }
            style={({ pressed }) => [styles.actionBtn, styles.actionBtnPrimary, pressed && styles.pressed]}
          >
            <Ionicons name="open-outline" size={18} color={_themeColors.textPrimary} />
            <Text style={styles.actionBtnText} numberOfLines={1} adjustsFontSizeToFit>
              OPEN ONLINE PRIVACY POLICY
            </Text>
          </Pressable>
          <Pressable
            onPress={() => navigation.navigate('PrivacyChoices')}
            style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}
          >
            <Ionicons name="options-outline" size={18} color={_themeColors.textPrimary} />
            <Text style={styles.actionBtnText}>MANAGE PRIVACY CHOICES</Text>
          </Pressable>
          <Pressable
            onPress={() => navigation.navigate('TermsOfUse')}
            style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}
          >
            <Ionicons name="document-text-outline" size={18} color={_themeColors.textPrimary} />
            <Text style={styles.actionBtnText}>READ TERMS OF USE</Text>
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
  title: { fontSize: 17, fontWeight: '900', color: '#059669', letterSpacing: 1 },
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
    borderColor: '#10B981',
    padding: 16,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '900',
    color: '#059669',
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
  inlineLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    paddingVertical: 6,
  },
  inlineLinkText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.accentRed,
    textDecorationLine: 'underline',
    flexShrink: 1,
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
    borderColor: '#3B82F6',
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
