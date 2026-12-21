import React, { useMemo } from 'react';
import { Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGame } from '../context/GameContext';
import { ThemeColors } from '../theme';

interface PrivacyConsentModalProps {
  visible: boolean;
}

export const PrivacyConsentModal: React.FC<PrivacyConsentModalProps> = ({ visible }) => {
  const { colors: _themeColors, setPersonalizedAds } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);

  if (!visible) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => {}}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.iconCircle}>
            <Ionicons name="shield-checkmark" size={28} color={_themeColors.accentRed} />
          </View>

          <Text style={styles.title}>Your Privacy Choices</Text>
          <Text style={styles.body}>
            MatchStick Mind Puzzle is free to play and supported by ads. Choose how ads are shown
            before playing. You can change or withdraw your choice anytime in{' '}
            <Text style={styles.bold}>Settings → Privacy Choices</Text>.
          </Text>

          <View style={styles.linksRow}>
            <Pressable
              onPress={() =>
                Linking.openURL('https://khanmaaz01.github.io/matchstickmindpuzzle/privacy-policy.html')
              }
            >
              <Text style={styles.linkText}>Privacy Policy</Text>
            </Pressable>
            <Text style={styles.linkDot}>•</Text>
            <Pressable
              onPress={() =>
                Linking.openURL(
                  'https://khanmaaz01.github.io/matchstickmindpuzzle/terms-and-conditions.html'
                )
              }
            >
              <Text style={styles.linkText}>Terms &amp; Conditions</Text>
            </Pressable>
          </View>

          <Pressable
            onPress={() => setPersonalizedAds(true)}
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
          >
            <Text style={styles.primaryBtnText}>ACCEPT PERSONALIZED ADS</Text>
          </Pressable>

          <Pressable
            onPress={() => setPersonalizedAds(false)}
            style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
          >
            <Text style={styles.secondaryBtnText}>NON-PERSONALIZED ADS ONLY</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
};

const makeStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: COLORS.overlay,
      justifyContent: 'center',
      alignItems: 'center',
      padding: 20,
    },
    card: {
      width: '100%',
      maxWidth: 380,
      backgroundColor: COLORS.cardBackground,
      borderRadius: 20,
      borderWidth: 2,
      borderColor: COLORS.unlockedBorder,
      padding: 22,
      alignItems: 'center',
    },
    iconCircle: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: COLORS.tintRed,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 12,
    },
    title: {
      fontSize: 19,
      fontWeight: '900',
      color: COLORS.textPrimary,
      textAlign: 'center',
      marginBottom: 8,
    },
    body: {
      fontSize: 13,
      lineHeight: 19,
      color: COLORS.textSecondary,
      textAlign: 'center',
      marginBottom: 14,
    },
    bold: {
      fontWeight: '800',
      color: COLORS.textPrimary,
    },
    linksRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginBottom: 18,
    },
    linkText: {
      fontSize: 12.5,
      fontWeight: '800',
      color: COLORS.accentRed,
      textDecorationLine: 'underline',
    },
    linkDot: {
      fontSize: 12,
      color: COLORS.textSecondary,
    },
    primaryBtn: {
      width: '100%',
      backgroundColor: COLORS.accentRed,
      paddingVertical: 13,
      borderRadius: 12,
      alignItems: 'center',
      marginBottom: 10,
    },
    primaryBtnText: {
      color: COLORS.white,
      fontSize: 13,
      fontWeight: '900',
      letterSpacing: 0.6,
    },
    secondaryBtn: {
      width: '100%',
      backgroundColor: COLORS.unlockedTile,
      borderWidth: 1.5,
      borderColor: COLORS.unlockedBorder,
      paddingVertical: 12,
      borderRadius: 12,
      alignItems: 'center',
    },
    secondaryBtnText: {
      color: COLORS.textPrimary,
      fontSize: 12.5,
      fontWeight: '800',
      letterSpacing: 0.5,
    },
    pressed: {
      opacity: 0.85,
    },
  });
