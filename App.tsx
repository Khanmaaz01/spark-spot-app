import { GestureHandlerRootView } from 'react-native-gesture-handler';
import React, { useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DarkTheme, DefaultTheme, NavigationContainer, NavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { GameProvider, useGame } from './src/context/GameContext';
import { SplashLoadingScreen } from './src/components/SplashLoadingScreen';
import { FloatingSpinButton } from './src/components/FloatingSpinButton';
import { PrivacyConsentModal } from './src/components/PrivacyConsentModal';
import { TRANSLATIONS } from './src/i18n/translations';
import { HomeScreen } from './src/screens/HomeScreen';
import { StageSelectScreen } from './src/screens/StageSelectScreen';
import { LeagueScreen } from './src/screens/LeagueScreen';
import { ShopScreen } from './src/screens/ShopScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { GameplayScreen } from './src/screens/GameplayScreen';
import { MathPuzzleScreen } from './src/screens/MathPuzzleScreen';
import { RiddleScreen } from './src/screens/RiddleScreen';
import { BlockPuzzleScreen } from './src/screens/BlockPuzzleScreen';
import { MemoryPuzzleScreen } from './src/screens/MemoryPuzzleScreen';
import { WordPuzzleScreen } from './src/screens/WordPuzzleScreen';
import { CrushPuzzleScreen } from './src/screens/CrushPuzzleScreen';
import { JigsawPuzzleScreen } from './src/screens/JigsawPuzzleScreen';
import { SparkPuzzleScreen } from './src/screens/SparkPuzzleScreen';
import { FireLeapScreen } from './src/screens/FireLeapScreen';
import { PrivacyPolicyScreen } from './src/screens/PrivacyPolicyScreen';
import { TermsOfUseScreen } from './src/screens/TermsOfUseScreen';
import { PrivacyChoicesScreen } from './src/screens/PrivacyChoicesScreen';
import { AboutScreen } from './src/screens/AboutScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { LeagueDetailScreen } from './src/screens/LeagueDetailScreen';
import { ShopDetailScreen } from './src/screens/ShopDetailScreen';
import { MainTabParamList, RootStackParamList } from './src/types/puzzle';
import { useResponsive } from './src/utils/responsive';
import { syncPlayerToFirebase } from './src/utils/firebaseLeaderboard';
import { setupReminderNotifications } from './src/utils/notifications';
import { pauseAllSoundEffects, playSoundEffect, syncBackgroundMusic } from './src/utils/soundEffects';

const Stack = createNativeStackNavigator<RootStackParamList>();
const ProfileStack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

function ProfileTabStack() {
  return (
    <ProfileStack.Navigator screenOptions={{ headerShown: false }}>
      <ProfileStack.Screen name="Profile" component={ProfileScreen} />
      <ProfileStack.Screen name="Settings" component={SettingsScreen} />
    </ProfileStack.Navigator>
  );
}

function MainTabs() {
  const { language, colors } = useGame();
  const { isCoverOrCompact } = useResponsive();
  const t = TRANSLATIONS[language];

  return (
    <Tab.Navigator
      initialRouteName="Home"
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.accentRed,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          backgroundColor: colors.cardBackground,
          borderTopColor: colors.unlockedBorder,
          borderTopWidth: 1,
          height: isCoverOrCompact ? 54 : 62,
          paddingBottom: isCoverOrCompact ? 5 : 8,
          paddingTop: isCoverOrCompact ? 4 : 6,
        },
        tabBarLabelStyle: {
          fontSize: isCoverOrCompact ? 10 : 11,
          fontWeight: '800',
          letterSpacing: 0.4,
        },
        tabBarIcon: ({ color, size, focused }) => {
          let iconName: keyof typeof Ionicons.glyphMap = 'home';
          if (route.name === 'Home') iconName = focused ? 'grid' : 'grid-outline';
          if (route.name === 'League') iconName = focused ? 'trophy' : 'trophy-outline';
          if (route.name === 'Shop') iconName = focused ? 'cart' : 'cart-outline';
          if (route.name === 'Profile') iconName = focused ? 'person' : 'person-outline';
          return <Ionicons name={iconName} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ tabBarLabel: t.home }} />
      <Tab.Screen name="League" component={LeagueScreen} options={{ tabBarLabel: t.league }} />
      <Tab.Screen name="Shop" component={ShopScreen} options={{ tabBarLabel: t.shop }} />
      <Tab.Screen name="Profile" component={ProfileTabStack} options={{ tabBarLabel: 'Profile' }} />
    </Tab.Navigator>
  );
}

const GAMEPLAY_ROUTES = new Set<string>([
  'Gameplay',
  'MathPuzzle',
  'RiddlePuzzle',
  'BlockPuzzle',
  'MemoryPuzzle',
  'WordPuzzle',
  'CrushPuzzle',
  'JigsawPuzzle',
  'PrivacyPolicy',
  'TermsOfUse',
  'PrivacyChoices',
  'About',
  'Profile',
]);

function RootApp() {
  const {
    isLoaded,
    darkModeEnabled,
    colors,
    privacyConsentUpdatedAt,
    musicEnabled,
    soundEnabled,
    modes,
    completedCount,
    coins,
    hintsRemaining,
    totalPlaySeconds,
    sessionsCount,
  } = useGame();
  const { isAuthLoading, user } = useAuth();
  const [showSplash, setShowSplash] = useState(true);
  const [activeRouteName, setActiveRouteName] = useState<string>('MainTabs');
  const navRef = useRef<NavigationContainerRef<RootStackParamList>>(null);
  const lastTouchRef = useRef(0);

  const navTheme = darkModeEnabled
    ? {
        ...DarkTheme,
        colors: {
          ...DarkTheme.colors,
          background: colors.background,
          card: colors.cardBackground,
          text: colors.textPrimary,
          border: colors.unlockedBorder,
        },
      }
    : {
        ...DefaultTheme,
        colors: {
          ...DefaultTheme.colors,
          background: colors.background,
          card: colors.cardBackground,
          text: colors.textPrimary,
          border: colors.unlockedBorder,
        },
      };

  const syncRouteName = () => {
    const current = navRef.current?.getCurrentRoute()?.name;
    if (current) setActiveRouteName(current);
  };

  useEffect(() => {
    if (!isLoaded) return;
    syncBackgroundMusic(musicEnabled);
  }, [isLoaded, musicEnabled]);

  useEffect(() => {
    if (!isLoaded) return;
    void setupReminderNotifications();
  }, [isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    void syncPlayerToFirebase(modes, completedCount, user, {
      coins,
      hintsRemaining,
      totalPlaySeconds,
      sessionsCount,
    });
  }, [isLoaded, modes, completedCount, user, coins, hintsRemaining, totalPlaySeconds, sessionsCount]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'background' || nextState === 'inactive') {
        pauseAllSoundEffects();
        if (isLoaded) {
          void syncPlayerToFirebase(modes, completedCount, user, {
            coins,
            hintsRemaining,
            totalPlaySeconds,
            sessionsCount,
          });
        }
      } else if (nextState === 'active' && isLoaded) {
        syncBackgroundMusic(musicEnabled);
      }
    });
    return () => sub.remove();
  }, [isLoaded, musicEnabled, modes, completedCount, user, coins, hintsRemaining, totalPlaySeconds, sessionsCount]);

  const handleGlobalTouch = () => {
    const now = Date.now();
    if (now - lastTouchRef.current < 120) return;
    lastTouchRef.current = now;
    if (soundEnabled) {
      playSoundEffect('tap', true);
    }
    if (isLoaded && musicEnabled) {
      syncBackgroundMusic(true);
    }
  };

  const hideFloatingSpin = GAMEPLAY_ROUTES.has(activeRouteName);

  return (
    <View
      onTouchStart={handleGlobalTouch}
      style={{
        flex: 1,
        width: '100%',
        backgroundColor: colors.background,
      }}
    >
      <NavigationContainer
        ref={navRef}
        theme={navTheme}
        onReady={syncRouteName}
        onStateChange={syncRouteName}
      >
        <StatusBar style={darkModeEnabled ? 'light' : 'dark'} />
        <Stack.Navigator
          initialRouteName="MainTabs"
          screenOptions={{
            headerShown: false,
            animation: 'slide_from_right',
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen name="MainTabs" component={MainTabs} />
          <Stack.Screen name="StageSelect" component={StageSelectScreen} />
          <Stack.Screen name="Gameplay" component={GameplayScreen} />
          <Stack.Screen name="MathPuzzle" component={MathPuzzleScreen} />
          <Stack.Screen name="RiddlePuzzle" component={RiddleScreen} />
          <Stack.Screen name="BlockPuzzle" component={BlockPuzzleScreen} />
          <Stack.Screen name="MemoryPuzzle" component={MemoryPuzzleScreen} />
          <Stack.Screen name="WordPuzzle" component={WordPuzzleScreen} />
          <Stack.Screen name="CrushPuzzle" component={CrushPuzzleScreen} />
          <Stack.Screen name="JigsawPuzzle" component={JigsawPuzzleScreen} />
          <Stack.Screen name="SparkPuzzle" component={SparkPuzzleScreen} />
          <Stack.Screen name="FireLeapPuzzle" component={FireLeapScreen} />
          <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} />
          <Stack.Screen name="TermsOfUse" component={TermsOfUseScreen} />
          <Stack.Screen name="PrivacyChoices" component={PrivacyChoicesScreen} />
          <Stack.Screen name="About" component={AboutScreen} />
          <Stack.Screen name="Profile" component={ProfileScreen} />
          <Stack.Screen name="Settings" component={SettingsScreen} />
          <Stack.Screen name="LeagueDetail" component={LeagueDetailScreen} />
          <Stack.Screen name="ShopDetail" component={ShopDetailScreen} />
        </Stack.Navigator>
      </NavigationContainer>
      {!showSplash && !hideFloatingSpin && <FloatingSpinButton />}
      <PrivacyConsentModal visible={isLoaded && !showSplash && privacyConsentUpdatedAt === null} />
      {showSplash && (
        <SplashLoadingScreen
          isReady={isLoaded && !isAuthLoading}
          onFinish={() => setShowSplash(false)}
        />
      )}
    </View>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#EAE0D0' }}>
      <SafeAreaProvider>
        <AuthProvider>
          <GameProvider>
            <RootApp />
          </GameProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
