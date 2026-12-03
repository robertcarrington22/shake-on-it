import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { api } from './api';

export type PushStatus = 'on' | 'off' | 'ask' | 'unsupported';

// Show bet notifications even while the app is open; the in-app list updates live underneath.
if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

let currentToken: string | null = null;

/** The last notification the user tapped (phones only; the web build has no notifications). */
export const useNotificationTap: () => Notifications.NotificationResponse | null | undefined =
  Platform.OS === 'web' ? () => null : Notifications.useLastNotificationResponse;

async function ensureChannel() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('bets', {
      name: 'Challenges',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 120, 80, 120],
      lightColor: '#0E0D0B',
    });
  }
}

export async function pushStatus(): Promise<PushStatus> {
  if (Platform.OS === 'web') return 'unsupported';
  const p = await Notifications.getPermissionsAsync();
  if (p.granted) return 'on';
  return p.canAskAgain ? 'ask' : 'off';
}

function projectId(): string | undefined {
  return (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ?? Constants.easConfig?.projectId;
}

/**
 * Ask (if needed) and register this device. Returns the resulting status.
 * In demo mode, or without an EAS project id, the device still gets permission so local
 * notifications work, but no remote token is registered.
 */
export async function enablePush(ask: boolean): Promise<PushStatus> {
  if (Platform.OS === 'web') return 'unsupported';
  await ensureChannel();
  let p = await Notifications.getPermissionsAsync();
  if (!p.granted && ask && p.canAskAgain) p = await Notifications.requestPermissionsAsync();
  if (!p.granted) return p.canAskAgain ? 'ask' : 'off';
  if (api.demo) return 'on';
  const id = projectId();
  if (!id) {
    console.warn('Push: no EAS projectId. Run `npx eas-cli@latest init` to enable remote notifications.');
    return 'on';
  }
  try {
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId: id });
    currentToken = data;
    await api.registerPushToken(data, Platform.OS as 'ios' | 'android');
  } catch (e) {
    console.warn('Push: could not get a token', e);
  }
  return 'on';
}

export async function disablePushForThisDevice() {
  if (currentToken) await api.unregisterPushToken(currentToken).catch(() => {});
  currentToken = null;
}
