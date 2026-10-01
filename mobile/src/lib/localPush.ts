import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

/** Local notification, used by demo mode so it feels like the real thing in Expo Go. */
export async function localPush(title: string, body: string, betId: string) {
  if (Platform.OS === 'web') return;
  try {
    const p = await Notifications.getPermissionsAsync();
    if (!p.granted) return;
    await Notifications.scheduleNotificationAsync({ content: { title, body, data: { betId } }, trigger: null });
  } catch {
    /* not available */
  }
}
