// Driver location sharing. While a delivery is picked up, the driver's position is upserted into
// driver_locations (one row per driver, so it does not matter which delivery started it).
// Android keeps running in the background through a notifee foreground service of type "location";
// iOS through the "location" background mode. Android's foreground service needs the location
// permission granted before it starts.
import AsyncStorage from '@react-native-async-storage/async-storage';
import notifee, { AndroidForegroundServiceType, AndroidImportance } from '@notifee/react-native';
import Geolocation from '@react-native-community/geolocation';
import { PermissionsAndroid, Platform } from 'react-native';
import { isLocationTracking, setLocationTracking } from '@/lib/trackingState';
import { supabase } from '@/lib/supabase';
import {
  LOCATION_DISTANCE_FILTER_M,
  LOCATION_HEARTBEAT_MS,
  LOCATION_MESSAGES,
  LOCATION_TICK_MS,
  LOCATION_UPLOAD_MS,
  PUSH_SMALL_ICON,
  TRACKING_CHANNEL,
} from '@/utils/constant';

// started: sharing now. already: sharing (or starting). denied: the system refused location access.
// declined: the driver chose Not Now on the explainer. unavailable: no signed-in user, or the service would not start.
export type SharingResult = 'started' | 'already' | 'denied' | 'declined' | 'unavailable';

const PERMISSION_DENIED_CODE = 1;
const IOS_EXPLAINED_KEY = 'quickdrop.locationExplained';

interface Fix {
  lat: number;
  lng: number;
}

let watchId: number | null = null;
let tick: ReturnType<typeof setInterval> | null = null;
let driverId: string | null = null;
let latest: Fix | null = null;
// A fix has arrived that has not been sent yet
let fresh = false;
let lastAttemptAt = Number.NEGATIVE_INFINITY;
let lastSentAt = Number.NEGATIVE_INFINITY;
let uploading = false;
let starting = false;

function configure(): void {
  // The app asks for permission itself (after the explainer); the library must not ask on its own
  Geolocation.setRNConfiguration({
    skipPermissionRequests: true,
    authorizationLevel: 'always',
    enableBackgroundLocationUpdates: true,
  });
}

type Permission = 'granted' | 'denied' | 'declined';

// `explain` shows the explainer and says whether the driver wants to go on. It runs at most once, and only
// when a system prompt is actually needed. Without it the call is silent: it never asks for anything.
async function androidPermission(explain?: () => Promise<boolean>): Promise<Permission> {
  const fine = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
  const background =
    Number(Platform.Version) < 29 ||
    (await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.ACCESS_BACKGROUND_LOCATION));
  if (fine && background) {
    return 'granted';
  }
  if (!explain) {
    return fine ? 'granted' : 'denied';
  }
  if (!(await explain())) {
    return 'declined';
  }
  if (!fine) {
    const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
    if (result !== PermissionsAndroid.RESULTS.GRANTED) {
      return 'denied';
    }
  }
  if (!background) {
    // Optional: sharing also runs under the foreground service when the driver only allows "while using the app"
    await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_BACKGROUND_LOCATION);
  }
  return 'granted';
}

// iOS has no call that reads the permission without asking, so the explainer is shown once per install
async function iosPermission(explain?: () => Promise<boolean>): Promise<Permission> {
  if (!explain) {
    // The watch itself reports a refusal (see startWatch)
    return 'granted';
  }
  if ((await AsyncStorage.getItem(IOS_EXPLAINED_KEY)) === null) {
    if (!(await explain())) {
      return 'declined';
    }
    await AsyncStorage.setItem(IOS_EXPLAINED_KEY, '1');
  }
  return new Promise<Permission>(resolve => {
    Geolocation.requestAuthorization(
      () => resolve('granted'),
      () => resolve('denied'),
    );
  });
}

async function showForegroundNotification(): Promise<void> {
  await notifee.createChannel({
    id: TRACKING_CHANNEL.id,
    name: TRACKING_CHANNEL.name,
    importance: AndroidImportance.LOW,
  });
  await notifee.displayNotification({
    id: TRACKING_CHANNEL.id,
    title: LOCATION_MESSAGES.notificationTitle,
    body: LOCATION_MESSAGES.notificationBody,
    android: {
      channelId: TRACKING_CHANNEL.id,
      asForegroundService: true,
      ongoing: true,
      smallIcon: PUSH_SMALL_ICON,
      foregroundServiceTypes: [AndroidForegroundServiceType.FOREGROUND_SERVICE_TYPE_LOCATION],
      pressAction: { id: 'default' },
    },
  });
}

// Sends the latest position when one is due: never more than once per LOCATION_UPLOAD_MS; right away
// for a new fix; and, with no new fix, again after LOCATION_HEARTBEAT_MS, because a driver who stands
// still gets no fixes (distanceFilter) and the customer would otherwise see "Last seen".
async function uploadIfDue(): Promise<void> {
  if (!latest || !driverId || uploading) {
    return;
  }
  const now = Date.now();
  if (now - lastAttemptAt < LOCATION_UPLOAD_MS) {
    return;
  }
  if (!fresh && now - lastSentAt < LOCATION_HEARTBEAT_MS) {
    return;
  }
  const sending = latest;
  uploading = true;
  lastAttemptAt = now;
  fresh = false;
  try {
    const { error } = await supabase
      .from('driver_locations')
      .upsert(
        { driver_id: driverId, lat: sending.lat, lng: sending.lng, recorded_at: new Date(now).toISOString() },
        { onConflict: 'driver_id' },
      );
    if (error) {
      throw new Error(error.message);
    }
    lastSentAt = now;
  } catch {
    // Offline or refused: try again as soon as the next upload is allowed
    fresh = true;
  } finally {
    uploading = false;
  }
}

function startWatch(): void {
  watchId = Geolocation.watchPosition(
    ({ coords }) => {
      latest = { lat: coords.latitude, lng: coords.longitude };
      fresh = true;
      uploadIfDue();
    },
    error => {
      if (error.code === PERMISSION_DENIED_CODE) {
        stopSharing();
      }
    },
    {
      enableHighAccuracy: true,
      distanceFilter: LOCATION_DISTANCE_FILTER_M,
      interval: LOCATION_UPLOAD_MS,
      fastestInterval: LOCATION_UPLOAD_MS,
    },
  );
  tick = setInterval(uploadIfDue, LOCATION_TICK_MS);
}

export async function startSharing(explain?: () => Promise<boolean>): Promise<SharingResult> {
  if (isLocationTracking() || starting) {
    return 'already';
  }
  starting = true;
  try {
    const { data } = await supabase.auth.getSession();
    driverId = data.session?.user.id ?? null;
    if (!driverId) {
      return 'unavailable';
    }
    const permission = await (Platform.OS === 'android' ? androidPermission(explain) : iosPermission(explain));
    if (permission !== 'granted') {
      return permission;
    }
    configure();
    if (Platform.OS === 'android') {
      await showForegroundNotification();
    }
    startWatch();
    setLocationTracking(true);
    return 'started';
  } catch {
    return 'unavailable';
  } finally {
    starting = false;
  }
}

export async function stopSharing(): Promise<void> {
  if (watchId !== null) {
    Geolocation.clearWatch(watchId);
    watchId = null;
  }
  if (tick !== null) {
    clearInterval(tick);
    tick = null;
  }
  latest = null;
  fresh = false;
  lastAttemptAt = Number.NEGATIVE_INFINITY;
  lastSentAt = Number.NEGATIVE_INFINITY;
  driverId = null;
  const wasSharing = isLocationTracking();
  setLocationTracking(false);
  if (wasSharing && Platform.OS === 'android') {
    try {
      await notifee.stopForegroundService();
    } catch {
      // Already stopped
    }
  }
}
