import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement, ReactNode } from 'react';
import { Linking, Platform } from 'react-native';
import { act } from 'react-test-renderer';
import { ApiError } from '@/api/errors';
import { useDeliveryDetail } from '@/features/driver/DeliveryDetail/hooks/useDeliveryDetail';
import type { DeliveryDetailData } from '@/types/models';
import { DELIVERY_ERRORS } from '@/utils/constant';
import { renderHook } from './support/renderHook';

const mockGetDelivery = jest.fn();
const mockAdvance = jest.fn();
const mockUseRealtime = jest.fn();
const mockStartSharing = jest.fn();
let mockTracking = false;
let mockBattery = { level: 80, isLowPowerMode: false };

jest.mock('@/api/deliveries.api', () => ({
  getDelivery: (id: string) => mockGetDelivery(id),
  advance: (id: string, to: string) => mockAdvance(id, to),
}));
jest.mock('@/lib/location', () => ({ startSharing: (...a: unknown[]) => mockStartSharing(...a) }));
jest.mock('@/hooks/useBattery', () => ({ useBattery: () => mockBattery }));
jest.mock('@/hooks/useIsTracking', () => ({ useIsTracking: () => mockTracking }));
jest.mock('@/hooks/useRealtime', () => ({ useRealtime: (o: unknown) => mockUseRealtime(o) }));

const BASE: DeliveryDetailData = {
  id: 'd-1',
  number: 'QD-1045',
  status: 'assigned',
  address: '220 King St W, Unit 4',
  customer: 'Maya R.',
  itemCount: 2,
  items: [
    { name: 'Cold Brew Coffee', quantity: 1 },
    { name: 'Greek Yogurt', quantity: 1 },
  ],
  dropoff: { lat: 43.65, lng: -79.38 },
  assignedAt: '2026-12-16T18:00:00Z',
  pickedUpAt: null,
  deliveredAt: null,
};

const clients: QueryClient[] = [];
const unmounts: (() => Promise<void>)[] = [];
const onDelivered = jest.fn();

async function render() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  clients.push(client);
  const wrapper = ({ children }: { children: ReactNode }): ReactElement => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const hook = await renderHook(() => useDeliveryDetail({ deliveryId: 'd-1', onDelivered }), wrapper);
  unmounts.push(hook.unmount);
  return hook;
}
const flush = () =>
  act(async () => {
    await new Promise<void>(resolve => setTimeout(resolve, 5));
  });

afterEach(async () => {
  // One at a time: overlapping act() calls break React's act state for the tests after them
  for (const unmount of unmounts.splice(0)) {
    await unmount();
  }
  clients.splice(0).forEach(client => client.clear());
});
beforeEach(() => {
  jest.clearAllMocks();
  mockGetDelivery.mockResolvedValue(BASE);
  mockAdvance.mockResolvedValue(undefined);
  mockTracking = false;
  mockBattery = { level: 80, isLowPowerMode: false };
  mockStartSharing.mockResolvedValue('started');
});

describe('useDeliveryDetail: states', () => {
  it('is loading, then ready', async () => {
    let release!: (value: DeliveryDetailData) => void;
    mockGetDelivery.mockImplementation(() => new Promise<DeliveryDetailData>(r => (release = r)));
    const { result } = await render();
    expect(result.current.status).toBe('loading');
    await act(async () => release(BASE));
    await flush();
    expect(result.current.status).toBe('ready');
  });

  it('is notFound when the delivery cannot be read, and an error when loading fails', async () => {
    mockGetDelivery.mockResolvedValue(null);
    const missing = await render();
    await flush();
    expect(missing.result.current.status).toBe('notFound');

    mockGetDelivery.mockRejectedValue(new Error('offline'));
    const failed = await render();
    await flush();
    expect(failed.result.current.status).toBe('error');
  });

  it('listens to this delivery', async () => {
    await render();
    expect(mockUseRealtime).toHaveBeenCalledWith(
      expect.objectContaining({ table: 'deliveries', filter: 'id=eq.d-1' }),
    );
  });
});

describe('useDeliveryDetail: what it shows', () => {
  it('shows the order, address, customer line, items and drop-off', async () => {
    const { result } = await render();
    await flush();
    expect(result.current.title).toBe('Order QD-1045');
    expect(result.current.address).toBe('220 King St W, Unit 4');
    expect(result.current.sub).toBe('Maya R. · 2 items');
    expect(result.current.items).toHaveLength(2);
    expect(result.current.dropoff).toEqual({ lat: 43.65, lng: -79.38 });
    expect(result.current.alert).toBeNull();
  });

  it('offers Mark Picked Up when assigned and Mark Delivered when picked up', async () => {
    const assigned = await render();
    await flush();
    expect(assigned.result.current.action).toMatchObject({ label: 'Mark Picked Up', to: 'picked_up' });

    mockGetDelivery.mockResolvedValue({ ...BASE, status: 'picked_up' });
    const pickedUp = await render();
    await flush();
    expect(pickedUp.result.current.action).toMatchObject({ label: 'Mark Delivered', to: 'delivered' });
  });

  it('offers nothing once delivered', async () => {
    mockGetDelivery.mockResolvedValue({ ...BASE, status: 'delivered', dropoff: null });
    const { result } = await render();
    await flush();
    expect(result.current.action).toBeNull();
  });

  it('leaves out the customer when the server gave no name', async () => {
    mockGetDelivery.mockResolvedValue({ ...BASE, customer: null });
    const { result } = await render();
    await flush();
    expect(result.current.sub).toBe('2 items');
  });
});

describe('useDeliveryDetail: cancelled by the customer', () => {
  it('warns, drops the action and the map', async () => {
    mockGetDelivery.mockResolvedValue({ ...BASE, status: 'cancelled', customer: null, dropoff: null });
    const { result } = await render();
    await flush();
    expect(result.current.badgeStatus).toBe('cancelled');
    expect(result.current.action).toBeNull();
    expect(result.current.dropoff).toBeNull();
    expect(result.current.alert).toEqual({
      tone: 'warning',
      title: 'Order cancelled',
      message: 'This order was cancelled by the customer.',
    });
  });

  it('turns into the cancelled state when a refetch brings the new status', async () => {
    const { result } = await render();
    await flush();
    expect(result.current.action).not.toBeNull();
    mockGetDelivery.mockResolvedValue({ ...BASE, status: 'cancelled', dropoff: null });
    await act(async () => {
      await result.current.retry();
    });
    await flush();
    expect(result.current.action).toBeNull();
    expect(result.current.alert?.tone).toBe('warning');
  });
});

describe('useDeliveryDetail: status change', () => {
  it('marks picked up and reloads', async () => {
    const { result } = await render();
    await flush();
    mockGetDelivery.mockResolvedValue({ ...BASE, status: 'picked_up' });
    await act(async () => result.current.onAdvance());
    await flush();
    expect(mockAdvance).toHaveBeenCalledWith('d-1', 'picked_up');
    expect(mockGetDelivery).toHaveBeenCalledTimes(2);
    expect(result.current.action).toMatchObject({ to: 'delivered' });
    expect(onDelivered).not.toHaveBeenCalled();
  });

  it('marks delivered and reports the order number', async () => {
    mockGetDelivery.mockResolvedValue({ ...BASE, status: 'picked_up' });
    const { result } = await render();
    await flush();
    await act(async () => result.current.onAdvance());
    await flush();
    expect(mockAdvance).toHaveBeenCalledWith('d-1', 'delivered');
    expect(onDelivered).toHaveBeenCalledWith('QD-1045');
  });

  it('blocks a second tap while the request is in flight', async () => {
    let release!: () => void;
    mockAdvance.mockImplementation(() => new Promise<void>(r => (release = r)));
    const { result } = await render();
    await flush();
    await act(async () => result.current.onAdvance());
    expect(result.current.advancing).toBe(true);
    await act(async () => result.current.onAdvance());
    expect(mockAdvance).toHaveBeenCalledTimes(1);
    await act(async () => release());
    await flush();
    expect(result.current.advancing).toBe(false);
  });

  it.each([
    ['22023', DELIVERY_ERRORS['22023']],
    ['P0002', DELIVERY_ERRORS.P0002],
    ['42501', DELIVERY_ERRORS['42501']],
    ['network', DELIVERY_ERRORS.network],
  ])('shows friendly text for the server error %s and reloads', async (code, message) => {
    mockAdvance.mockRejectedValue(new ApiError(code, 'raw database message'));
    const { result } = await render();
    await flush();
    await act(async () => result.current.onAdvance());
    await flush();
    expect(result.current.alert).toEqual({ tone: 'danger', title: "Couldn't update", message });
    expect(mockGetDelivery).toHaveBeenCalledTimes(2);
    expect(onDelivered).not.toHaveBeenCalled();
  });

  it('uses the generic text for an unknown failure and clears it on the next try', async () => {
    mockAdvance.mockRejectedValueOnce(new Error('boom'));
    const { result } = await render();
    await flush();
    await act(async () => result.current.onAdvance());
    await flush();
    expect(result.current.alert?.message).toBe(DELIVERY_ERRORS.fallback);
    await act(async () => result.current.onAdvance());
    await flush();
    expect(result.current.alert).toBeNull();
  });
});

describe('useDeliveryDetail: sharing the driver location', () => {
  const pickedUp = { ...BASE, status: 'picked_up' as const };
  // Starts like the real library: asks the explainer first, then reports what the driver chose
  const withExplainer = () =>
    mockStartSharing.mockImplementation(async (explain: () => Promise<boolean>) =>
      (await explain()) ? 'started' : 'declined',
    );

  it('starts sharing after Mark Picked Up succeeds, not before and not for Mark Delivered', async () => {
    const { result } = await render();
    await flush();
    mockAdvance.mockImplementation(async () => {
      expect(mockStartSharing).not.toHaveBeenCalled();
    });
    await act(async () => result.current.onAdvance());
    await flush();
    expect(mockStartSharing).toHaveBeenCalledTimes(1);

    mockStartSharing.mockClear();
    mockGetDelivery.mockResolvedValue(pickedUp);
    const next = await render();
    await flush();
    await act(async () => next.result.current.onAdvance());
    await flush();
    expect(mockAdvance).toHaveBeenLastCalledWith('d-1', 'delivered');
    expect(mockStartSharing).not.toHaveBeenCalled();
  });

  it('does not start sharing when the pickup fails', async () => {
    mockAdvance.mockRejectedValue(new ApiError('22023', 'x'));
    const { result } = await render();
    await flush();
    await act(async () => result.current.onAdvance());
    await flush();
    expect(mockStartSharing).not.toHaveBeenCalled();
  });

  it('opens the explainer, waits for the answer, and keeps the pickup either way', async () => {
    withExplainer();
    const { result } = await render();
    await flush();
    mockGetDelivery.mockResolvedValue(pickedUp);
    await act(async () => result.current.onAdvance());
    await flush();
    expect(result.current.explainerOpen).toBe(true);
    await act(async () => result.current.onExplainerAnswer(true));
    await flush();
    expect(result.current.explainerOpen).toBe(false);
    expect(result.current.badgeStatus).toBe('picked_up');
  });

  it('after Not Now it says location is off and offers to share again', async () => {
    withExplainer();
    const { result } = await render();
    await flush();
    mockGetDelivery.mockResolvedValue(pickedUp);
    await act(async () => result.current.onAdvance());
    await flush();
    await act(async () => result.current.onExplainerAnswer(false));
    await flush();
    expect(result.current.location).toBe('off');
    expect(result.current.locationBlocked).toBe(false);
    await act(async () => result.current.onLocationAction());
    await flush();
    expect(mockStartSharing).toHaveBeenCalledTimes(2);
    // Asking again goes through the explainer again
    expect(result.current.explainerOpen).toBe(true);
    await act(async () => result.current.onExplainerAnswer(true));
    await flush();
    expect(result.current.explainerOpen).toBe(false);
  });

  it('when the system blocked location, the action opens Settings instead of asking again', async () => {
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    mockStartSharing.mockResolvedValue('denied');
    const { result } = await render();
    await flush();
    mockGetDelivery.mockResolvedValue(pickedUp);
    await act(async () => result.current.onAdvance());
    await flush();
    expect(result.current.locationBlocked).toBe(true);
    mockStartSharing.mockClear();
    await act(async () => result.current.onLocationAction());
    expect(openSettings).toHaveBeenCalledTimes(1);
    expect(mockStartSharing).not.toHaveBeenCalled();
    openSettings.mockRestore();
  });

  it('shows "sharing" while tracking, "off" when picked up and not tracking, and nothing otherwise', async () => {
    mockGetDelivery.mockResolvedValue(pickedUp);
    mockTracking = true;
    const sharing = await render();
    await flush();
    expect(sharing.result.current.location).toBe('sharing');

    mockTracking = false;
    const off = await render();
    await flush();
    expect(off.result.current.location).toBe('off');

    mockGetDelivery.mockResolvedValue(BASE);
    const beforePickup = await render();
    await flush();
    expect(beforePickup.result.current.location).toBeNull();

    mockGetDelivery.mockResolvedValue({ ...BASE, status: 'delivered', dropoff: null });
    const delivered = await render();
    await flush();
    expect(delivered.result.current.location).toBeNull();
  });

  it('says nothing is wrong while the explainer or the system prompt is still being answered', async () => {
    withExplainer();
    const { result } = await render();
    await flush();
    mockGetDelivery.mockResolvedValue(pickedUp);
    await act(async () => result.current.onAdvance());
    await flush();
    expect(result.current.explainerOpen).toBe(true);
    expect(result.current.location).toBeNull();
    await act(async () => result.current.onExplainerAnswer(true));
  });

  it('answers a pending explainer with Not Now when the screen goes away', async () => {
    let answer: boolean | undefined;
    mockStartSharing.mockImplementation(async (explain: () => Promise<boolean>) => {
      answer = await explain();
      return 'declined';
    });
    const { result, unmount } = await render();
    await flush();
    await act(async () => result.current.onAdvance());
    await flush();
    unmounts.pop();
    await unmount();
    await flush();
    expect(answer).toBe(false);
  });
});

describe('useDeliveryDetail: battery check before pickup', () => {
  const lowBattery = { level: 15, isLowPowerMode: false };

  it('asks first when the battery is low, and does not mark picked up yet', async () => {
    mockBattery = lowBattery;
    const { result } = await render();
    await flush();
    await act(async () => result.current.onAdvance());
    expect(mockAdvance).not.toHaveBeenCalled();
    expect(result.current.battery).toEqual(lowBattery);
  });

  it('asks in Low Power Mode at any level', async () => {
    mockBattery = { level: 90, isLowPowerMode: true };
    const { result } = await render();
    await flush();
    await act(async () => result.current.onAdvance());
    expect(mockAdvance).not.toHaveBeenCalled();
    expect(result.current.battery).not.toBeNull();
  });

  it('goes straight ahead on a healthy battery, and never asks when the level is unknown', async () => {
    mockBattery = { level: -1, isLowPowerMode: false };
    const { result } = await render();
    await flush();
    await act(async () => result.current.onAdvance());
    await flush();
    expect(result.current.battery).toBeNull();
    expect(mockAdvance).toHaveBeenCalledWith('d-1', 'picked_up');
  });

  it('Not Now closes the question and leaves the delivery as it is', async () => {
    mockBattery = lowBattery;
    const { result } = await render();
    await flush();
    await act(async () => result.current.onAdvance());
    await act(async () => result.current.onBatteryNotNow());
    expect(result.current.battery).toBeNull();
    expect(mockAdvance).not.toHaveBeenCalled();
    expect(mockStartSharing).not.toHaveBeenCalled();
  });

  it('Start Anyway marks picked up, then the location explainer follows as usual', async () => {
    mockBattery = lowBattery;
    const { result } = await render();
    await flush();
    mockGetDelivery.mockResolvedValue({ ...BASE, status: 'picked_up' });
    await act(async () => result.current.onAdvance());
    await act(async () => result.current.onBatteryStartAnyway());
    await flush();
    expect(mockAdvance).toHaveBeenCalledWith('d-1', 'picked_up');
    expect(mockStartSharing).toHaveBeenCalledTimes(1);
    expect(result.current.battery).toBeNull();
  });

  it('hides the question by itself when the level rises to 20 or Battery Saver turns off', async () => {
    mockBattery = lowBattery;
    const { result, update } = await render();
    await flush();
    await act(async () => result.current.onAdvance());
    expect(result.current.battery).not.toBeNull();
    mockBattery = { level: 20, isLowPowerMode: false };
    await update();
    expect(result.current.battery).toBeNull();
  });

  it('never asks before Mark Delivered', async () => {
    mockGetDelivery.mockResolvedValue({ ...BASE, status: 'picked_up' });
    mockBattery = lowBattery;
    const { result } = await render();
    await flush();
    await act(async () => result.current.onAdvance());
    await flush();
    expect(mockAdvance).toHaveBeenCalledWith('d-1', 'delivered');
  });
});

describe('useDeliveryDetail: navigate', () => {
  let openURL: jest.SpyInstance;
  beforeEach(() => {
    openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
  });
  afterEach(() => openURL.mockRestore());

  it('is available while assigned or picked up, and not once delivered or cancelled', async () => {
    const assigned = await render();
    await flush();
    expect(assigned.result.current.canNavigate).toBe(true);

    mockGetDelivery.mockResolvedValue({ ...BASE, status: 'picked_up' });
    const pickedUp = await render();
    await flush();
    expect(pickedUp.result.current.canNavigate).toBe(true);

    mockGetDelivery.mockResolvedValue({ ...BASE, status: 'delivered', dropoff: null });
    const delivered = await render();
    await flush();
    expect(delivered.result.current.canNavigate).toBe(false);

    mockGetDelivery.mockResolvedValue({ ...BASE, status: 'cancelled', dropoff: null });
    const cancelled = await render();
    await flush();
    expect(cancelled.result.current.canNavigate).toBe(false);
  });

  it('opens Google Maps navigation on Android', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const { result } = await render();
    await flush();
    await act(async () => result.current.onNavigate());
    expect(openURL).toHaveBeenCalledTimes(1);
    expect(openURL).toHaveBeenCalledWith('google.navigation:q=43.65,-79.38');
  });

  it('opens Apple Maps on iOS', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    const { result } = await render();
    await flush();
    await act(async () => result.current.onNavigate());
    expect(openURL).toHaveBeenCalledWith('maps://?daddr=43.65,-79.38');
  });

  it('falls back to the web link when the maps app cannot be opened', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    openURL.mockRejectedValueOnce(new Error('no handler'));
    const { result } = await render();
    await flush();
    await act(async () => result.current.onNavigate());
    expect(openURL).toHaveBeenLastCalledWith(
      'https://www.google.com/maps/dir/?api=1&destination=43.65,-79.38',
    );
  });

  it('does not crash when neither link can be opened', async () => {
    openURL.mockRejectedValue(new Error('nothing'));
    const { result } = await render();
    await flush();
    await expect(act(async () => result.current.onNavigate())).resolves.not.toThrow();
    expect(openURL).toHaveBeenCalledTimes(2);
  });
});
