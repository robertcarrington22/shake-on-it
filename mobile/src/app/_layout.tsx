import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { Stack, router, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import {
  SchibstedGrotesk_400Regular,
  SchibstedGrotesk_500Medium,
  SchibstedGrotesk_600SemiBold,
  SchibstedGrotesk_700Bold,
  SchibstedGrotesk_800ExtraBold,
  SchibstedGrotesk_900Black,
} from '@expo-google-fonts/schibsted-grotesk';
import { IBMPlexMono_500Medium, IBMPlexMono_600SemiBold } from '@expo-google-fonts/ibm-plex-mono';
import { enablePush, useNotificationTap } from '@/lib/push';
import { useTheme } from '@/lib/theme';
import { SessionProvider, useSession } from '@/state/session';
import { DataProvider } from '@/state/data';
import { AppearanceProvider } from '@/state/appearance';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Nav() {
  const t = useTheme();
  const { ready, session, profile } = useSession();
  const segments = useSegments();
  const [fonts, fontErr] = useFonts({
    SchibstedGrotesk_400Regular, SchibstedGrotesk_500Medium, SchibstedGrotesk_600SemiBold,
    SchibstedGrotesk_700Bold, SchibstedGrotesk_800ExtraBold, SchibstedGrotesk_900Black,
    IBMPlexMono_500Medium, IBMPlexMono_600SemiBold,
  });
  const go = ready && (fonts || !!fontErr);
  useEffect(() => {
    if (go) SplashScreen.hideAsync().catch(() => {});
  }, [go]);

  // Signed-out users only see sign-in; signed-in users without a profile finish onboarding first.
  const first = (segments[0] as string | undefined) ?? 'index';
  useEffect(() => {
    if (!go) return;
    if (!session && !['welcome', 'verify'].includes(first)) router.replace('/welcome');
    else if (session && !profile && first !== 'profile') router.replace('/profile');
  }, [go, session, profile, first]);

  // Register this device for pushes once signed in, if notifications are already allowed (never prompts here).
  useEffect(() => {
    if (session && profile) enablePush(false).catch(() => {});
  }, [session, profile]);

  // Tapping a notification opens that bet (or the sender's profile for follows).
  const lastResponse = useNotificationTap();
  const handled = useRef<string | null>(null);
  useEffect(() => {
    if (Platform.OS === 'web' || !go || !session || !profile || !lastResponse) return;
    const id = lastResponse.notification.request.identifier;
    if (handled.current === id) return;
    handled.current = id;
    const betId = lastResponse.notification.request.content.data?.betId as string | undefined;
    if (betId) router.push({ pathname: '/bet/[id]', params: { id: betId } });
  }, [lastResponse, go, session, profile]);

  if (!go) return null;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg }, animation: 'slide_from_right' }}>
      <Stack.Screen name="index" options={{ animation: 'none' }} />
      <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
      <Stack.Screen name="home" options={{ animation: 'fade', gestureEnabled: false }} />
      <Stack.Screen name="new" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AppearanceProvider>
          <SessionProvider>
            <DataProvider>
              <Nav />
            </DataProvider>
          </SessionProvider>
        </AppearanceProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
