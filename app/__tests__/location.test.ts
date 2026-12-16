import notifee from '@notifee/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Geolocation from '@react-native-community/geolocation';
import { PermissionsAndroid, Platform } from 'react-native';
import { startSharing, stopSharing } from '@/lib/location';
import { isLocationTracking } from '@/lib/trackingState';

const mockGetSession = jest.fn();
const mockUpsert = jest.fn();
const mockFrom = jest.fn((..._a: unknown[]) => ({ upsert: mockUpsert }));
jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: { getSession: () => mockGetSession() },
    from: (...a: unknown[]) => mockFrom(...a),
  },
}));

const geo = Geolocation as unknown as Record<string, jest.Mock>;
const mockedNotifee = notifee as unknown as Record<string, jest.Mock>;
const storage = AsyncStorage as unknown as Record<string, jest.Mock>;

type Fix = (position: { coords: { latitude: number; longitude: number } }) => void;
let onFix: Fix;
let onError: (error: { code: number }) => void;
const fix = (latitude: number, longitude: number) => onFix({ coords: { latitude, longitude } });

const FINE = 'android.permission.ACCESS_FINE_LOCATION';
const BACKGROUND = 'android.permission.ACCESS_BACKGROUND_LOCATION';
let granted: Record<string, boolean>;
let requestResult: Record<string, string>;
const requested: string[] = [];

function setPlatform(os: 'android' | 'ios', version: number | string = 34) {
  jest.replaceProperty(Platform, 'OS', os);
  jest.spyOn(Platform, 'Version', 'get').mockReturnValue(version as never);
}

beforeEach(async () => {
  jest.useFakeTimers();
  jest.setSystemTime(0);
  jest.clearAllMocks();
  await storage.clear();
  requested.length = 0;
  granted = { [FINE]: true, [BACKGROUND]: true };
  requestResult = { [FINE]: 'granted', [BACKGROUND]: 'granted' };
  setPlatform('android', 34);
  jest.spyOn(PermissionsAndroid, 'check').mockImplementation(async p => granted[p] ?? false);
  jest.spyOn(PermissionsAndroid, 'request').mockImplementation((async (p: string) => {
    requested.push(p);
    return requestResult[p];
  }) as never);
  mockGetSession.mockResolvedValue({ data: { session: { user: { id: 'drv-1' } } } });
  mockUpsert.mockResolvedValue({ error: null });
  geo.watchPosition.mockImplementation((success: Fix, error: typeof onError) => {
    onFix = success;
    onError = error;
    return 7;
  });
  geo.requestAuthorization.mockImplementation((success?: () => void) => success?.());
  mockedNotifee.displayNotification.mockResolvedValue('id');
});
afterEach(async () => {
  await stopSharing();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const advance = (ms: number) => jest.advanceTimersByTimeAsync(ms);

describe('startSharing: permission (Android)', () => {
  it('starts without asking when everything is already allowed, and never shows the explainer', async () => {
    const explain = jest.fn().mockResolvedValue(true);
    expect(await startSharing(explain)).toBe('started');
    expect(explain).not.toHaveBeenCalled();
    expect(requested).toEqual([]);
  });

  it('asks once with the explainer, then for location, then for "all the time"', async () => {
    granted = { [FINE]: false, [BACKGROUND]: false };
    const explain = jest.fn().mockResolvedValue(true);
    expect(await startSharing(explain)).toBe('started');
    expect(explain).toHaveBeenCalledTimes(1);
    expect(requested).toEqual([FINE, BACKGROUND]);
  });

  it('asks only for "all the time" when location is already allowed', async () => {
    granted = { [FINE]: true, [BACKGROUND]: false };
    const explain = jest.fn().mockResolvedValue(true);
    await startSharing(explain);
    expect(explain).toHaveBeenCalledTimes(1);
    expect(requested).toEqual([BACKGROUND]);
  });

  it('does not ask for "all the time" below Android 10', async () => {
    setPlatform('android', 28);
    granted = { [FINE]: true, [BACKGROUND]: false };
    const explain = jest.fn().mockResolvedValue(true);
    expect(await startSharing(explain)).toBe('started');
    expect(explain).not.toHaveBeenCalled();
    expect(requested).toEqual([]);
  });

  it('still starts when the driver only allows "while using the app"', async () => {
    granted = { [FINE]: false, [BACKGROUND]: false };
    requestResult[BACKGROUND] = 'denied';
    expect(await startSharing(async () => true)).toBe('started');
    expect(isLocationTracking()).toBe(true);
  });

  it('is declined, and asks for nothing, when the driver taps Not Now', async () => {
    granted = { [FINE]: false, [BACKGROUND]: false };
    expect(await startSharing(async () => false)).toBe('declined');
    expect(requested).toEqual([]);
    expect(geo.watchPosition).not.toHaveBeenCalled();
    expect(isLocationTracking()).toBe(false);
  });

  it('is denied, and starts nothing, when location access is refused', async () => {
    granted = { [FINE]: false, [BACKGROUND]: false };
    requestResult[FINE] = 'never_ask_again';
    expect(await startSharing(async () => true)).toBe('denied');
    expect(requested).toEqual([FINE]);
    expect(geo.watchPosition).not.toHaveBeenCalled();
    expect(mockedNotifee.displayNotification).not.toHaveBeenCalled();
  });

  it('a silent start (resume) never asks and is denied without location access', async () => {
    granted = { [FINE]: false, [BACKGROUND]: false };
    expect(await startSharing()).toBe('denied');
    expect(requested).toEqual([]);
    granted = { [FINE]: true, [BACKGROUND]: false };
    expect(await startSharing()).toBe('started');
    expect(requested).toEqual([]);
  });
});

describe('startSharing: permission (iOS)', () => {
  beforeEach(() => setPlatform('ios', '18.0'));

  it('shows the explainer the first time only, then asks the system', async () => {
    const explain = jest.fn().mockResolvedValue(true);
    expect(await startSharing(explain)).toBe('started');
    expect(explain).toHaveBeenCalledTimes(1);
    expect(geo.requestAuthorization).toHaveBeenCalledTimes(1);
    await stopSharing();
    expect(await startSharing(explain)).toBe('started');
    expect(explain).toHaveBeenCalledTimes(1);
  });

  it('is declined on Not Now, and denied when the system refuses', async () => {
    expect(await startSharing(async () => false)).toBe('declined');
    expect(geo.requestAuthorization).not.toHaveBeenCalled();
    geo.requestAuthorization.mockImplementation((_s?: () => void, error?: (e: unknown) => void) => error?.({ code: 1 }));
    expect(await startSharing(async () => true)).toBe('denied');
    expect(isLocationTracking()).toBe(false);
  });

  it('starts silently without prompting, and shows no foreground notification', async () => {
    expect(await startSharing()).toBe('started');
    expect(geo.requestAuthorization).not.toHaveBeenCalled();
    expect(mockedNotifee.displayNotification).not.toHaveBeenCalled();
  });
});

describe('startSharing: what starts', () => {
  it('keeps running in the background on Android through a location foreground service', async () => {
    await startSharing();
    expect(mockedNotifee.createChannel).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'tracking', importance: 2 }),
    );
    const shown = mockedNotifee.displayNotification.mock.calls[0][0];
    expect(shown.title).toBe('Sharing your location');
    expect(shown.android).toMatchObject({
      channelId: 'tracking',
      asForegroundService: true,
      ongoing: true,
      foregroundServiceTypes: [8],
    });
  });

  it('configures background updates, and watches with high accuracy', async () => {
    await startSharing();
    expect(geo.setRNConfiguration).toHaveBeenCalledWith({
      skipPermissionRequests: true,
      authorizationLevel: 'always',
      enableBackgroundLocationUpdates: true,
    });
    expect(geo.watchPosition).toHaveBeenLastCalledWith(expect.any(Function), expect.any(Function), {
      enableHighAccuracy: true,
      distanceFilter: 15,
      interval: 5000,
      fastestInterval: 5000,
    });
  });

  it('marks tracking on, so the client keeps refreshing its token in the background', async () => {
    expect(isLocationTracking()).toBe(false);
    await startSharing();
    expect(isLocationTracking()).toBe(true);
  });

  it('does nothing when it is already sharing, or a start is in progress', async () => {
    const first = startSharing();
    expect(await startSharing()).toBe('already');
    expect(await first).toBe('started');
    expect(await startSharing()).toBe('already');
    expect(geo.watchPosition).toHaveBeenCalledTimes(1);
  });

  it('is unavailable without a signed-in user, or when the service cannot start', async () => {
    mockGetSession.mockResolvedValueOnce({ data: { session: null } });
    expect(await startSharing()).toBe('unavailable');
    mockedNotifee.displayNotification.mockRejectedValueOnce(new Error('SecurityException'));
    expect(await startSharing()).toBe('unavailable');
    expect(geo.watchPosition).not.toHaveBeenCalled();
    expect(isLocationTracking()).toBe(false);
  });
});

describe('uploads', () => {
  const lastRow = () => mockUpsert.mock.calls.at(-1)?.[0];

  it('sends the first fix right away, for this driver, with the time', async () => {
    await startSharing();
    jest.setSystemTime(1_000);
    fix(43.65, -79.38);
    await advance(0);
    expect(mockFrom).toHaveBeenCalledWith('driver_locations');
    expect(mockUpsert).toHaveBeenCalledWith(
      { driver_id: 'drv-1', lat: 43.65, lng: -79.38, recorded_at: new Date(1_000).toISOString() },
      { onConflict: 'driver_id' },
    );
  });

  it('sends nothing before the first fix', async () => {
    await startSharing();
    await advance(60_000);
    expect(mockUpsert).not.toHaveBeenCalled();
  });

  it('never sends more than once per 5 s, and then sends the latest fix, not an older one', async () => {
    await startSharing();
    fix(1, 1);
    await advance(0);
    expect(mockUpsert).toHaveBeenCalledTimes(1);
    await advance(1_000);
    fix(2, 2);
    await advance(1_000);
    fix(3, 3);
    await advance(1_000);
    expect(mockUpsert).toHaveBeenCalledTimes(1);
    await advance(2_100);
    expect(mockUpsert).toHaveBeenCalledTimes(2);
    expect(lastRow()).toMatchObject({ lat: 3, lng: 3 });
  });

  it('sends a new fix right away once 5 s have passed', async () => {
    await startSharing();
    fix(1, 1);
    await advance(6_000);
    fix(2, 2);
    await advance(0);
    expect(mockUpsert).toHaveBeenCalledTimes(2);
    expect(lastRow()).toMatchObject({ lat: 2, lng: 2 });
  });

  it('heartbeat: a driver who stands still still reports every 15 s, even with no new fix', async () => {
    await startSharing();
    fix(43.65, -79.38);
    await advance(0);
    expect(mockUpsert).toHaveBeenCalledTimes(1);
    await advance(14_000);
    expect(mockUpsert).toHaveBeenCalledTimes(1);
    await advance(2_000);
    expect(mockUpsert).toHaveBeenCalledTimes(2);
    expect(lastRow()).toMatchObject({ lat: 43.65, lng: -79.38 });
    await advance(15_000);
    expect(mockUpsert).toHaveBeenCalledTimes(3);
    await advance(15_000);
    expect(mockUpsert).toHaveBeenCalledTimes(4);
  });

  it('heartbeat time stamps the resend with the moment it is sent', async () => {
    await startSharing();
    fix(1, 1);
    await advance(0);
    await advance(15_000);
    expect(lastRow().recorded_at).toBe(new Date(15_000).toISOString());
  });

  it('a failed upload is retried at the next allowed moment, not after the heartbeat', async () => {
    await startSharing();
    mockUpsert.mockResolvedValueOnce({ error: { message: 'offline' } });
    fix(1, 1);
    await advance(0);
    expect(mockUpsert).toHaveBeenCalledTimes(1);
    await advance(4_000);
    expect(mockUpsert).toHaveBeenCalledTimes(1);
    await advance(1_100);
    expect(mockUpsert).toHaveBeenCalledTimes(2);
    expect(lastRow()).toMatchObject({ lat: 1, lng: 1 });
  });

  it('survives an upload that throws, and keeps trying', async () => {
    await startSharing();
    mockUpsert.mockRejectedValueOnce(new Error('boom'));
    fix(1, 1);
    await advance(6_000);
    expect(mockUpsert).toHaveBeenCalledTimes(2);
  });

  it('waits for an upload in flight instead of sending two at once', async () => {
    await startSharing();
    let finish!: (value: unknown) => void;
    mockUpsert.mockImplementationOnce(() => new Promise(resolve => (finish = resolve)));
    fix(1, 1);
    await advance(6_000);
    fix(2, 2);
    await advance(6_000);
    expect(mockUpsert).toHaveBeenCalledTimes(1);
    finish({ error: null });
    await advance(1_100);
    expect(mockUpsert).toHaveBeenCalledTimes(2);
    expect(lastRow()).toMatchObject({ lat: 2, lng: 2 });
  });
});

describe('errors and stopping', () => {
  it('stops sharing when the system takes the permission away', async () => {
    await startSharing();
    onError({ code: 1 });
    await advance(0);
    expect(isLocationTracking()).toBe(false);
    expect(geo.clearWatch).toHaveBeenCalledWith(7);
  });

  it('keeps sharing through a temporary error such as a timeout', async () => {
    await startSharing();
    onError({ code: 3 });
    await advance(0);
    expect(isLocationTracking()).toBe(true);
  });

  it('stopSharing ends the watch, the timer and the foreground service', async () => {
    await startSharing();
    fix(1, 1);
    await advance(0);
    await stopSharing();
    expect(geo.clearWatch).toHaveBeenCalledWith(7);
    expect(mockedNotifee.stopForegroundService).toHaveBeenCalledTimes(1);
    expect(isLocationTracking()).toBe(false);
    mockUpsert.mockClear();
    await advance(60_000);
    expect(mockUpsert).not.toHaveBeenCalled();
  });

  it('stopSharing does nothing when not sharing, and never throws', async () => {
    await stopSharing();
    expect(mockedNotifee.stopForegroundService).not.toHaveBeenCalled();
    await startSharing();
    mockedNotifee.stopForegroundService.mockRejectedValueOnce(new Error('already stopped'));
    await expect(stopSharing()).resolves.toBeUndefined();
  });

  it('can start again after stopping, from a clean state', async () => {
    await startSharing();
    fix(1, 1);
    await advance(0);
    await stopSharing();
    mockUpsert.mockClear();
    await startSharing();
    await advance(60_000);
    expect(mockUpsert).not.toHaveBeenCalled();
    fix(2, 2);
    await advance(0);
    expect(mockUpsert).toHaveBeenCalledTimes(1);
  });

  it('does not touch the foreground service on iOS', async () => {
    setPlatform('ios', '18.0');
    await startSharing();
    await stopSharing();
    expect(mockedNotifee.stopForegroundService).not.toHaveBeenCalled();
  });
});
