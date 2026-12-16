// Driver push notifications. The server sends a `notification` message, so Android shows it by itself
// while the app is in the background or killed; this file only has to create the channel it names,
// show the message while the app is open, register the device, and route a tap to the delivery.
import notifee, { AndroidImportance, EventType } from '@notifee/react-native';
import type { Event } from '@notifee/react-native';
import {
  AuthorizationStatus,
  deleteToken,
  getInitialNotification,
  getMessaging,
  getToken,
  hasPermission,
  onMessage,
  onNotificationOpenedApp,
  onTokenRefresh,
  requestPermission,
} from '@react-native-firebase/messaging';
import { PermissionsAndroid, Platform } from 'react-native';
import { supabase } from '@/lib/supabase';
import { setPendingLink } from '@/navigation/pendingLink';
import { PUSH_CHANNEL, PUSH_SMALL_ICON } from '@/utils/constant';
import { deliveryLinkFrom } from '@/utils/helper';

export type PushPermission = 'granted' | 'denied';

// Push never blocks sign in, so its failures are swallowed; in development say which step failed
// (the error message only, never a token) so a silent failure can be found.
export function warnPush(step: string, error: unknown): void {
  if (__DEV__) {
    console.warn(`[push] ${step} failed:`, error instanceof Error ? error.message : String(error));
  }
}

// Android 13 (API 33) added the runtime notification permission; older versions always allow it
const needsAndroidPermission = () => Platform.OS === 'android' && Number(Platform.Version) >= 33;

const fromIosStatus = (status: number): PushPermission =>
  status === AuthorizationStatus.AUTHORIZED || status === AuthorizationStatus.PROVISIONAL
    ? 'granted'
    : 'denied';

async function requestPushPermission(): Promise<PushPermission> {
  if (Platform.OS === 'android') {
    if (!needsAndroidPermission()) {
      return 'granted';
    }
    const result = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
    );
    return result === PermissionsAndroid.RESULTS.GRANTED ? 'granted' : 'denied';
  }
  return fromIosStatus(await requestPermission(getMessaging()));
}

// The current permission, without asking
export async function getPushPermission(): Promise<PushPermission> {
  if (Platform.OS === 'android') {
    if (!needsAndroidPermission()) {
      return 'granted';
    }
    const allowed = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    return allowed ? 'granted' : 'denied';
  }
  return fromIosStatus(await hasPermission(getMessaging()));
}

// The server decides who owns the token (the signed-in driver); a token another driver left on this phone moves over
async function registerToken(token: string): Promise<void> {
  const { error } = await supabase.rpc('register_device_token', {
    p_token: token,
    p_platform: Platform.OS === 'ios' ? 'ios' : 'android',
  });
  if (error) {
    throw new Error(error.message);
  }
}

// Asks for permission, creates the channel, and registers this device's token (and its refreshes).
// The token does not depend on the permission, so a denied driver who turns notifications on later
// in Settings starts receiving them without signing in again.
export async function registerForPush(): Promise<{ permission: PushPermission; stop: () => void }> {
  const permission = await requestPushPermission();
  await notifee.createChannel({
    id: PUSH_CHANNEL.id,
    name: PUSH_CHANNEL.name,
    importance: AndroidImportance.HIGH,
  });
  let stop = () => {};
  try {
    await registerToken(await getToken(getMessaging()));
    stop = onTokenRefresh(getMessaging(), token => {
      registerToken(token).catch(error => warnPush('token refresh registration', error));
    });
  } catch (error) {
    // No token yet (offline, or no APNs on a simulator): the next sign in tries again
    warnPush('device registration', error);
  }
  return { permission, stop };
}

// Called while still signed in. Removes this device from the driver, then retires the token so the
// next person on this phone gets a fresh one. It never blocks or fails the sign out.
export async function unregisterPush(): Promise<void> {
  try {
    const token = await getToken(getMessaging());
    await supabase.from('device_tokens').delete().eq('token', token);
  } catch {
    // Offline: the server also drops the row when FCM reports the token as dead
  }
  try {
    await deleteToken(getMessaging());
  } catch {
    // Nothing to retire
  }
}

// A tap on a delivery push becomes a link waiting for the app to be ready
function openDelivery(data: unknown): boolean {
  const link = deliveryLinkFrom(data);
  if (link) {
    setPendingLink(link);
  }
  return link !== null;
}

// FCM data values are strings or objects; a notifee notification keeps only what it is given
function stringData(data: Record<string, string | object> | undefined): Record<string, string> {
  return Object.fromEntries(
    Object.entries(data ?? {}).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
  );
}

// While the app is open Android shows no FCM notification, so the same message is shown here
export function listenForPush(): () => void {
  const messaging = getMessaging();
  const stopMessages = onMessage(messaging, async message => {
    const { title, body } = message.notification ?? {};
    if (!title && !body) {
      return;
    }
    try {
      await notifee.displayNotification({
        title,
        body,
        data: stringData(message.data),
        android: {
          channelId: PUSH_CHANNEL.id,
          smallIcon: PUSH_SMALL_ICON,
          pressAction: { id: 'default' },
        },
      });
    } catch {
      // A failed banner must not break the app
    }
  });
  // Tap on a system notification while the app was in the background
  const stopOpened = onNotificationOpenedApp(messaging, message => {
    openDelivery(message.data);
  });
  // Tap on the banner shown above while the app was open
  const stopForeground = notifee.onForegroundEvent(onNotificationEvent);
  return () => {
    stopMessages();
    stopOpened();
    stopForeground();
  };
}

// Tap on a notification the app itself displayed. Registered for foreground events and, in
// index.js, for background events (the banner is still in the tray after the app went to the background).
export async function onNotificationEvent({ type, detail }: Event): Promise<void> {
  if (type === EventType.PRESS) {
    openDelivery(detail.notification?.data);
  }
}

// App start: if a tap launched the app from a killed state, keep the delivery until the session is ready.
// Two sources: a system notification (FCM) and a banner the app displayed earlier (notifee).
export async function handleInitialPush(): Promise<void> {
  try {
    const initial = await getInitialNotification(getMessaging());
    if (openDelivery(initial?.data)) {
      return;
    }
    const banner = await notifee.getInitialNotification();
    openDelivery(banner?.notification.data);
  } catch {
    // Not launched by a notification
  }
}
