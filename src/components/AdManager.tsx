import React, { useEffect, useState, useMemo } from 'react';
import {
  Modal,
  NativeModules,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TurboModuleRegistry,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGame } from '../context/GameContext';
import { ThemeColors } from '../theme';

type GoogleMobileAdsModuleType = typeof import('react-native-google-mobile-ads');

function hasNativeAdMobModule(): boolean {
  if (Platform.OS === 'web') return false;
  return Boolean(
    TurboModuleRegistry.get('RNGoogleMobileAdsModule') ||
      (NativeModules as Record<string, unknown>)?.RNGoogleMobileAdsModule
  );
}

function getGoogleMobileAds(): GoogleMobileAdsModuleType | null {
  if (!hasNativeAdMobModule()) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('react-native-google-mobile-ads') as GoogleMobileAdsModuleType;
  } catch {
    return null;
  }
}

let adsSdkInitialized = false;
function ensureAdsSdkInitialized() {
  if (adsSdkInitialized) return;
  const gma = getGoogleMobileAds();
  if (!gma?.default) return;
  adsSdkInitialized = true;
  gma.default().initialize().catch(() => {});
}

export const GOOGLE_TEST_AD_IDS = {
  ANDROID_APP_ID: 'ca-app-pub-3940256099942544~3347511713',
  IOS_APP_ID: 'ca-app-pub-3940256099942544~1458002511',
  ANDROID_BANNER: 'ca-app-pub-3940256099942544/6300978111',
  IOS_BANNER: 'ca-app-pub-3940256099942544/2934735716',
  ANDROID_INTERSTITIAL: 'ca-app-pub-3940256099942544/1033173712',
  IOS_INTERSTITIAL: 'ca-app-pub-3940256099942544/4411468910',
  ANDROID_REWARDED: 'ca-app-pub-3940256099942544/5224354917',
  IOS_REWARDED: 'ca-app-pub-3940256099942544/1712485313',
} as const;

/**
 * Google AdMob Test / Configured Unit IDs (synced from Admin Panel /app-config).
 * Falls back to official Google AdMob Test Ad Unit IDs so ads can be tested immediately.
 */
export function useAdConfig() {
  const { remoteConfig, isAdFree } = useGame();
  const bannerUnitId =
    Platform.OS === 'ios'
      ? remoteConfig.admobIosBannerId || GOOGLE_TEST_AD_IDS.IOS_BANNER
      : remoteConfig.admobAndroidBannerId || GOOGLE_TEST_AD_IDS.ANDROID_BANNER;
  const interstitialUnitId =
    remoteConfig.admobInterstitialId ||
    (Platform.OS === 'ios'
      ? GOOGLE_TEST_AD_IDS.IOS_INTERSTITIAL
      : GOOGLE_TEST_AD_IDS.ANDROID_INTERSTITIAL);
  const rewardedUnitId =
    remoteConfig.admobRewardedId ||
    (Platform.OS === 'ios'
      ? GOOGLE_TEST_AD_IDS.IOS_REWARDED
      : GOOGLE_TEST_AD_IDS.ANDROID_REWARDED);
  const hasNativeAdSdk = hasNativeAdMobModule();

  return {
    adsEnabled: isAdFree ? false : Boolean(remoteConfig.adsEnabled),
    bannerEnabled: isAdFree
      ? false
      : Boolean(remoteConfig.adsEnabled && remoteConfig.bannerAdsEnabled),
    rewardedEnabled: Boolean(remoteConfig.adsEnabled && remoteConfig.rewardedAdsEnabled),
    interstitialEveryN: Math.max(1, remoteConfig.interstitialEveryNStages || 3),
    rewardedHints: Math.max(1, remoteConfig.rewardedAdHints || 1),
    rewardedCoins: Math.max(5, remoteConfig.rewardedAdCoins || 25),
    bannerUnitId,
    interstitialUnitId,
    rewardedUnitId,
    hasNativeAdSdk,
  };
}

/**
 * 320x50 Bottom Banner Ad (hidden automatically when user has Ad-Free upgrade).
 */
export const AdBannerBar: React.FC = () => {
  const { colors: _themeColors, darkModeEnabled } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const { isAdFree } = useGame();
  const { bannerEnabled, bannerUnitId, hasNativeAdSdk } = useAdConfig();
  const [useTestFallback, setUseTestFallback] = useState(false);
  const [nativeFailed, setNativeFailed] = useState(false);

  useEffect(() => {
    if (bannerEnabled && hasNativeAdSdk) {
      ensureAdsSdkInitialized();
    }
  }, [bannerEnabled, hasNativeAdSdk]);

  if (isAdFree || !bannerEnabled) return null;

  const gma = hasNativeAdSdk ? getGoogleMobileAds() : null;
  const testBannerId =
    Platform.OS === 'ios' ? GOOGLE_TEST_AD_IDS.IOS_BANNER : GOOGLE_TEST_AD_IDS.ANDROID_BANNER;
  const activeUnitId = useTestFallback ? testBannerId : bannerUnitId;

  if (gma?.BannerAd && gma?.BannerAdSize && !nativeFailed) {
    const NativeBannerAd = gma.BannerAd;
    return (
      <View style={styles.bannerWrap}>
        <NativeBannerAd
          key={activeUnitId}
          unitId={activeUnitId}
          size={gma.BannerAdSize.BANNER}
          onAdFailedToLoad={() => {
            if (!useTestFallback && activeUnitId !== testBannerId) {
              setUseTestFallback(true);
            } else {
              setNativeFailed(true);
            }
          }}
        />
      </View>
    );
  }

  return (
    <View style={styles.bannerWrap}>
      <View
        style={[
          styles.bannerBox,
          !darkModeEnabled && {
            backgroundColor: '#FFFFFF',
            borderColor: '#7C3AED',
            shadowColor: '#7C3AED',
          },
        ]}
      >
        <View style={[styles.adTag, !darkModeEnabled && { backgroundColor: '#7C3AED' }]}>
          <Text style={styles.adTagText}>AD</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.bannerTitle, !darkModeEnabled && { color: '#1E103C' }]} numberOfLines={1}>
            Sponsored Ad Banner (320×50)
          </Text>
          <Text style={[styles.bannerSub, !darkModeEnabled && { color: '#6D28D9' }]} numberOfLines={1}>
            {`Unit: ${bannerUnitId}`}
          </Text>
        </View>
        <Ionicons name="gift" size={18} color={darkModeEnabled ? '#F472B6' : '#7C3AED'} />
      </View>
    </View>
  );
};

interface InterstitialAdModalProps {
  visible: boolean;
  onClose: () => void;
}

/**
 * Full-screen Interstitial Ad with 4-second skip countdown.
 */
export const InterstitialAdModal: React.FC<InterstitialAdModalProps> = ({
  visible,
  onClose,
}) => {
  if (!visible) return null;
  return <InterstitialAdContent onClose={onClose} />;
};

const InterstitialAdContent: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { colors: _themeColors } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const { interstitialUnitId, hasNativeAdSdk } = useAdConfig();
  const [secondsLeft, setSecondsLeft] = useState(4);
  const [showingNative, setShowingNative] = useState(false);

  useEffect(() => {
    const gma = hasNativeAdSdk ? getGoogleMobileAds() : null;
    if (gma?.InterstitialAd && gma?.AdEventType) {
      ensureAdsSdkInitialized();
      const ad = gma.InterstitialAd.createForAdRequest(interstitialUnitId);
      const unsubLoaded = ad.addAdEventListener(gma.AdEventType.LOADED, () => {
        setShowingNative(true);
        ad.show().catch(() => {
          setShowingNative(false);
        });
      });
      const unsubClosed = ad.addAdEventListener(gma.AdEventType.CLOSED, () => {
        onClose();
      });
      const unsubError = ad.addAdEventListener(gma.AdEventType.ERROR, () => {
        setShowingNative(false);
      });
      ad.load();
      return () => {
        unsubLoaded();
        unsubClosed();
        unsubError();
      };
    }
    return undefined;
  }, [hasNativeAdSdk, interstitialUnitId, onClose]);

  useEffect(() => {
    if (showingNative) return undefined;
    const id = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [showingNative]);

  if (showingNative) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.fullBackdrop}>
        <View style={styles.interstitialCard}>
          <View style={styles.adHeaderRow}>
            <View style={styles.adTag}>
              <Text style={styles.adTagText}>INTERSTITIAL AD</Text>
            </View>
            {secondsLeft > 0 ? (
              <Text style={styles.countdownText}>Close in {secondsLeft}s</Text>
            ) : (
              <Pressable onPress={onClose} style={styles.closeAdBtn}>
                <Ionicons name="close" size={18} color={_themeColors.white} />
              </Pressable>
            )}
          </View>

          <View style={styles.adBody}>
            <Ionicons name="sparkles" size={44} color={_themeColors.hintYellow} />
            <Text style={styles.adHeadline}>Sponsored Brain Boost</Text>
            <Text style={styles.adDesc}>
              Full-screen Interstitial Ad slot triggered between stages or on pause.
            </Text>
            <Text style={[styles.bannerSub, { marginTop: 6 }]} numberOfLines={1}>
              Unit: {interstitialUnitId}
            </Text>
          </View>

          <Pressable
            disabled={secondsLeft > 0}
            onPress={onClose}
            style={[styles.adActionBtn, secondsLeft > 0 && { opacity: 0.5 }]}
          >
            <Text style={styles.adActionText}>
              {secondsLeft > 0 ? `PLEASE WAIT (${secondsLeft}s)` : 'CONTINUE GAME'}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
};

interface RewardedAdModalProps {
  visible: boolean;
  onRewardEarned: () => void;
  onCancel: () => void;
}

/**
 * Voluntary Rewarded Video Ad (5s preview) that grants Hints + Coins upon completion.
 */
export const RewardedAdModal: React.FC<RewardedAdModalProps> = ({
  visible,
  onRewardEarned,
  onCancel,
}) => {
  if (!visible) return null;
  return <RewardedAdContent onRewardEarned={onRewardEarned} onCancel={onCancel} />;
};

const RewardedAdContent: React.FC<{
  onRewardEarned: () => void;
  onCancel: () => void;
}> = ({ onRewardEarned, onCancel }) => {
  const { colors: _themeColors } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const { rewardedHints, rewardedCoins, rewardedUnitId, hasNativeAdSdk } = useAdConfig();
  const [secondsLeft, setSecondsLeft] = useState(5);
  const [showingNative, setShowingNative] = useState(false);

  useEffect(() => {
    const gma = hasNativeAdSdk ? getGoogleMobileAds() : null;
    if (gma?.RewardedAd && gma?.RewardedAdEventType && gma?.AdEventType) {
      ensureAdsSdkInitialized();
      const ad = gma.RewardedAd.createForAdRequest(rewardedUnitId);
      let earned = false;
      const unsubLoaded = ad.addAdEventListener(gma.RewardedAdEventType.LOADED, () => {
        setShowingNative(true);
        ad.show().catch(() => {
          setShowingNative(false);
        });
      });
      const unsubEarned = ad.addAdEventListener(gma.RewardedAdEventType.EARNED_REWARD, () => {
        earned = true;
        onRewardEarned();
      });
      const unsubClosed = ad.addAdEventListener(gma.AdEventType.CLOSED, () => {
        if (!earned) onCancel();
      });
      const unsubError = ad.addAdEventListener(gma.AdEventType.ERROR, () => {
        setShowingNative(false);
      });
      ad.load();
      return () => {
        unsubLoaded();
        unsubEarned();
        unsubClosed();
        unsubError();
      };
    }
    return undefined;
  }, [hasNativeAdSdk, onCancel, onRewardEarned, rewardedUnitId]);

  useEffect(() => {
    if (showingNative) return undefined;
    const id = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [showingNative]);

  if (showingNative) return null;

  const completed = secondsLeft <= 0;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.fullBackdrop}>
        <View style={styles.interstitialCard}>
          <View style={styles.adHeaderRow}>
            <View style={[styles.adTag, { backgroundColor: '#2E7D32' }]}>
              <Text style={styles.adTagText}>REWARDED VIDEO</Text>
            </View>
            <Pressable onPress={onCancel} style={styles.skipSmallBtn}>
              <Text style={styles.skipSmallText}>{completed ? 'Done' : 'Cancel'}</Text>
            </Pressable>
          </View>

          <View style={styles.adBody}>
            <Ionicons
              name={completed ? 'gift' : 'play-circle'}
              size={52}
              color={completed ? _themeColors.accentRed : _themeColors.hintYellow}
            />
            <Text style={styles.adHeadline}>
              {completed
                ? `Reward Unlocked!`
                : `Watching Ad... (${secondsLeft}s)`}
            </Text>
            <Text style={styles.adDesc}>
              {completed
                ? `Claim +${rewardedHints} Hint & +${rewardedCoins} Coins!`
                : `Finish watching to earn +${rewardedHints} Hint & +${rewardedCoins} Coins.`}
            </Text>
            <Text style={[styles.bannerSub, { marginTop: 6 }]} numberOfLines={1}>
              Unit: {rewardedUnitId}
            </Text>
          </View>

          <Pressable
            disabled={!completed}
            onPress={onRewardEarned}
            style={[
              styles.adActionBtn,
              { backgroundColor: completed ? _themeColors.hintYellow : _themeColors.ghostSlot },
            ]}
          >
            <Text style={styles.adActionText}>
              {completed ? 'CLAIM REWARD' : `WAIT ${secondsLeft}s...`}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
};

const makeStyles = (COLORS: ThemeColors) => StyleSheet.create({
  bannerWrap: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.background,
    borderTopWidth: 1,
    borderTopColor: COLORS.unlockedBorder,
    paddingVertical: 6,
    paddingHorizontal: 10,
    zIndex: 20,
  },
  bannerBox: {
    width: '100%',
    maxWidth: 340,
    height: 50,
    borderRadius: 14,
    backgroundColor: '#2D105A',
    borderWidth: 1.5,
    borderColor: '#A855F7',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    shadowColor: '#9333EA',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  adTag: {
    backgroundColor: '#EC4899',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 5,
  },
  adTagText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  bannerTitle: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  bannerSub: {
    fontSize: 9.5,
    color: '#E9D5FF',
    fontWeight: '600',
  },
  fullBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(26, 20, 16, 0.88)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 22,
  },
  interstitialCard: {
    width: '100%',
    maxWidth: 330,
    backgroundColor: COLORS.background,
    borderRadius: 18,
    padding: 20,
    borderWidth: 2,
    borderColor: COLORS.hintYellow,
  },
  adHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  countdownText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textSecondary,
  },
  closeAdBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.accentRed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipSmallBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  skipSmallText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  adBody: {
    alignItems: 'center',
    paddingVertical: 28,
    gap: 8,
  },
  adHeadline: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  adDesc: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  adActionBtn: {
    backgroundColor: COLORS.hintYellow,
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
  },
  adActionText: {
    fontSize: 13,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: 0.8,
  },
});
