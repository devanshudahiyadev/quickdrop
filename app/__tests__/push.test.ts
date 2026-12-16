import notifee, { AndroidImportance, EventType } from '@notifee/react-native';
import * as messaging from '@react-native-firebase/messaging';
import { PermissionsAndroid, Platform } from 'react-native';
import {
  getPushPermission,
  handleInitialPush,
  listenForPush,
  onNotificationEvent,
  registerForPush,
  unregisterPush,
} from '@/lib/push';
import { consumePendingLink } from '@/navigation/pendingLink';

const mockRpc = jest.fn();
const mockEq = jest.fn();
const mockDelete = jest.fn(() => ({ eq: mockEq }));
const mockFrom = jest.fn((..._a: unknown[]) => ({ delete: mockDelete }));
jest.mock('@/lib/supabase', () => ({
  supabase: {
    rpc: (...a: unknown[]) => mockRpc(...a),
    from: (...a: unknown[]) => mockFrom(...a),
  },
}));

const m = messaging as unknown as Record<string, jest.Mock>;
const mockedNotifee = notifee as unknown as Record<string, jest.Mock>;
const DELIVERY_DATA = { type: 'new_delivery', deliveryId: 'd-1' };

function setPlatform(os: 'android' | 'ios', version: number | string = 34) {
  jest.replaceProperty(Platform, 'OS', os);
  jest.spyOn(Platform, 'Version', 'get').mockReturnValue(version as never);
}

beforeEach(() => {
  jest.clearAllMocks();
  consumePendingLink();
  setPlatform('android', 34);
  mockRpc.mockResolvedValue({ error: null });
  mockEq.mockResolvedValue({ error: null });
  m.getToken.mockResolvedValue('tok-1');
  m.onMessage.mockReturnValue(jest.fn());
  m.onNotificationOpenedApp.mockReturnValue(jest.fn());
  m.onTokenRefresh.mockReturnValue(jest.fn());
  m.getInitialNotification.mockResolvedValue(null);
  m.requestPermission.mockResolvedValue(messaging.AuthorizationStatus.AUTHORIZED);
  m.hasPermission.mockResolvedValue(messaging.AuthorizationStatus.AUTHORIZED);
  mockedNotifee.onForegroundEvent.mockReturnValue(jest.fn());
  mockedNotifee.getInitialNotification.mockResolvedValue(null);
  jest.spyOn(PermissionsAndroid, 'request').mockResolvedValue('granted');
  jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(true);
});
afterEach(() => jest.restoreAllMocks());

describe('registerForPush', () => {
  it('asks for the notification permission on Android 13 and newer', async () => {
    const { permission } = await registerForPush();
    expect(PermissionsAndroid.request).toHaveBeenCalledWith('android.permission.POST_NOTIFICATIONS');
    expect(permission).toBe('granted');
  });

  it('does not ask on older Android, where notifications are always allowed', async () => {
    setPlatform('android', 32);
    const { permission } = await registerForPush();
    expect(PermissionsAndroid.request).not.toHaveBeenCalled();
    expect(permission).toBe('granted');
  });

  it('creates the high-importance deliveries channel the server names', async () => {
    await registerForPush();
    expect(mockedNotifee.createChannel).toHaveBeenCalledWith({
      id: 'deliveries',
      name: 'New deliveries',
      importance: AndroidImportance.HIGH,
    });
  });

  it('registers the token through the server function, with the platform', async () => {
    await registerForPush();
    expect(mockRpc).toHaveBeenCalledWith('register_device_token', { p_token: 'tok-1', p_platform: 'android' });
  });

  it('registers a refreshed token the same way', async () => {
    await registerForPush();
    const onRefresh = m.onTokenRefresh.mock.calls[0][1] as (token: string) => void;
    onRefresh('tok-2');
    expect(mockRpc).toHaveBeenLastCalledWith('register_device_token', { p_token: 'tok-2', p_platform: 'android' });
  });

  it('stops listening for token refreshes when asked', async () => {
    const stopRefresh = jest.fn();
    m.onTokenRefresh.mockReturnValue(stopRefresh);
    const { stop } = await registerForPush();
    stop();
    expect(stopRefresh).toHaveBeenCalled();
  });

  it('still registers the device when the permission is denied, and reports it', async () => {
    jest.spyOn(PermissionsAndroid, 'request').mockResolvedValue('denied');
    const { permission } = await registerForPush();
    expect(permission).toBe('denied');
    expect(mockedNotifee.createChannel).toHaveBeenCalled();
    expect(mockRpc).toHaveBeenCalled();
  });

  it('does not throw when the token cannot be fetched or saved', async () => {
    m.getToken.mockRejectedValueOnce(new Error('no APNs token'));
    await expect(registerForPush()).resolves.toMatchObject({ permission: 'granted' });
    mockRpc.mockResolvedValueOnce({ error: { message: 'offline' } });
    await expect(registerForPush()).resolves.toMatchObject({ permission: 'granted' });
  });

  it('uses the iOS permission prompt and platform on iOS', async () => {
    setPlatform('ios', '18.0');
    m.requestPermission.mockResolvedValue(messaging.AuthorizationStatus.DENIED);
    const { permission } = await registerForPush();
    expect(PermissionsAndroid.request).not.toHaveBeenCalled();
    expect(permission).toBe('denied');
    expect(mockRpc).toHaveBeenCalledWith('register_device_token', { p_token: 'tok-1', p_platform: 'ios' });
  });
});

describe('getPushPermission', () => {
  it('reads the Android permission without asking', async () => {
    expect(await getPushPermission()).toBe('granted');
    jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(false);
    expect(await getPushPermission()).toBe('denied');
    expect(PermissionsAndroid.request).not.toHaveBeenCalled();
  });

  it('is granted below Android 13 and follows the system status on iOS', async () => {
    setPlatform('android', 31);
    expect(await getPushPermission()).toBe('granted');
    setPlatform('ios', '18.0');
    expect(await getPushPermission()).toBe('granted');
    m.hasPermission.mockResolvedValue(messaging.AuthorizationStatus.DENIED);
    expect(await getPushPermission()).toBe('denied');
  });
});

describe('unregisterPush', () => {
  it("deletes this device's row and retires the token", async () => {
    await unregisterPush();
    expect(mockFrom).toHaveBeenCalledWith('device_tokens');
    expect(mockEq).toHaveBeenCalledWith('token', 'tok-1');
    expect(m.deleteToken).toHaveBeenCalled();
  });

  it('never throws, and still retires the token when the row cannot be deleted', async () => {
    mockEq.mockRejectedValue(new Error('offline'));
    await expect(unregisterPush()).resolves.toBeUndefined();
    expect(m.deleteToken).toHaveBeenCalled();
    m.getToken.mockRejectedValue(new Error('x'));
    m.deleteToken.mockRejectedValue(new Error('y'));
    await expect(unregisterPush()).resolves.toBeUndefined();
  });
});

describe('listenForPush: app open', () => {
  const message = (over: Record<string, unknown> = {}) => ({
    notification: { title: 'New delivery · QD-1045', body: '2 items to 220 King St W. Tap to open.' },
    data: { ...DELIVERY_DATA },
    ...over,
  });
  const deliver = async (msg: unknown) => {
    listenForPush();
    await (m.onMessage.mock.calls[0][1] as (x: unknown) => Promise<void>)(msg);
  };

  it('shows the same title and body as a banner on the deliveries channel, keeping the data', async () => {
    await deliver(message());
    expect(mockedNotifee.displayNotification).toHaveBeenCalledWith({
      title: 'New delivery · QD-1045',
      body: '2 items to 220 King St W. Tap to open.',
      data: DELIVERY_DATA,
      android: { channelId: 'deliveries', smallIcon: 'ic_notification', pressAction: { id: 'default' } },
    });
  });

  it('drops data values that are not strings', async () => {
    await deliver(message({ data: { ...DELIVERY_DATA, extra: { a: 1 } } }));
    expect(mockedNotifee.displayNotification.mock.calls[0][0].data).toEqual(DELIVERY_DATA);
  });

  it('shows nothing for a message without a notification, and survives a failed banner', async () => {
    await deliver({ data: DELIVERY_DATA });
    expect(mockedNotifee.displayNotification).not.toHaveBeenCalled();
    mockedNotifee.displayNotification.mockRejectedValueOnce(new Error('boom'));
    await expect(deliver(message())).resolves.toBeUndefined();
  });

  it('opens the delivery when the banner is tapped', () => {
    listenForPush();
    const onEvent = mockedNotifee.onForegroundEvent.mock.calls[0][0] as (e: unknown) => Promise<void>;
    onEvent({ type: EventType.PRESS, detail: { notification: { data: DELIVERY_DATA } } });
    expect(consumePendingLink()).toEqual({ type: 'delivery', id: 'd-1' });
  });

  it('opens the delivery when a system notification is tapped while the app was in the background', () => {
    listenForPush();
    (m.onNotificationOpenedApp.mock.calls[0][1] as (x: unknown) => void)({ data: DELIVERY_DATA });
    expect(consumePendingLink()).toEqual({ type: 'delivery', id: 'd-1' });
  });

  it('ignores a tap on anything that is not a delivery push', () => {
    listenForPush();
    (m.onNotificationOpenedApp.mock.calls[0][1] as (x: unknown) => void)({ data: { type: 'promo' } });
    (m.onNotificationOpenedApp.mock.calls[0][1] as (x: unknown) => void)({ data: { type: 'new_delivery' } });
    (m.onNotificationOpenedApp.mock.calls[0][1] as (x: unknown) => void)({});
    expect(consumePendingLink()).toBeNull();
  });

  it('removes every listener when stopped', () => {
    const stops = [jest.fn(), jest.fn(), jest.fn()];
    m.onMessage.mockReturnValue(stops[0]);
    m.onNotificationOpenedApp.mockReturnValue(stops[1]);
    mockedNotifee.onForegroundEvent.mockReturnValue(stops[2]);
    listenForPush()();
    stops.forEach(stop => expect(stop).toHaveBeenCalledTimes(1));
  });
});

describe('onNotificationEvent (also the background handler in index.js)', () => {
  it('opens the delivery on a press and ignores other events', async () => {
    await onNotificationEvent({ type: EventType.DISMISSED, detail: { notification: { data: DELIVERY_DATA } } } as never);
    expect(consumePendingLink()).toBeNull();
    await onNotificationEvent({ type: EventType.PRESS, detail: { notification: { data: DELIVERY_DATA } } } as never);
    expect(consumePendingLink()).toEqual({ type: 'delivery', id: 'd-1' });
  });
});

describe('handleInitialPush: the app was started by a tap', () => {
  it('keeps the delivery of a system notification (killed app)', async () => {
    m.getInitialNotification.mockResolvedValue({ data: DELIVERY_DATA });
    await handleInitialPush();
    expect(consumePendingLink()).toEqual({ type: 'delivery', id: 'd-1' });
  });

  it('keeps the delivery of a banner the app showed earlier (tapped after the app was killed)', async () => {
    mockedNotifee.getInitialNotification.mockResolvedValue({ notification: { data: DELIVERY_DATA } });
    await handleInitialPush();
    expect(consumePendingLink()).toEqual({ type: 'delivery', id: 'd-1' });
  });

  it('keeps nothing for a normal start, an unrelated notification, or an error', async () => {
    await handleInitialPush();
    expect(consumePendingLink()).toBeNull();
    m.getInitialNotification.mockResolvedValue({ data: { type: 'promo' } });
    await handleInitialPush();
    expect(consumePendingLink()).toBeNull();
    m.getInitialNotification.mockRejectedValue(new Error('x'));
    await expect(handleInitialPush()).resolves.toBeUndefined();
  });
});
