import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement, ReactNode } from 'react';
import { act } from 'react-test-renderer';
import { useTrackOrder } from '@/features/orders/TrackOrder/hooks/useTrackOrder';
import type { OrderDetailData } from '@/types/models';
import { etaMinutes } from '@/utils/helper';
import { renderHook } from './support/renderHook';

const mockGetOrder = jest.fn();
const mockGetLocation = jest.fn();
const mockGetName = jest.fn();
const mockGetDropoff = jest.fn();
const mockUseRealtime = jest.fn();
let mockNow = new Date(2026, 11, 16, 18, 30, 0).getTime();

jest.mock('@/api/orders.api', () => ({ getOrder: (id: string) => mockGetOrder(id) }));
jest.mock('@/api/tracking.api', () => ({
  getDriverLocation: (id: string) => mockGetLocation(id),
  getDriverName: (id: string) => mockGetName(id),
  getDropoff: () => mockGetDropoff(),
}));
jest.mock('@/hooks/useRealtime', () => ({ useRealtime: (o: unknown) => mockUseRealtime(o) }));
// A real clock re-renders the hook as time passes; this one does the same when a test calls mockTick()
let mockTick = () => {};
jest.mock('@/hooks/useNow', () => {
  const { useState } = require('react');
  return {
    useNow: () => {
      const [, setCount] = useState(0);
      mockTick = () => setCount((n: number) => n + 1);
      return mockNow;
    },
  };
});

const clock = (hour: number, minute: number) => new Date(2026, 11, 16, hour, minute).toISOString();
const ORDER: OrderDetailData = {
  id: 'o-1', number: 1044, status: 'paid', subtotalCents: 2000, deliveryFeeCents: 399, taxCents: 312, totalCents: 2711,
  createdAt: clock(18, 0), paidAt: clock(18, 1), cancelledAt: null,
  items: [
    { productId: 'p-1', name: 'Bananas', unitPriceCents: 240, quantity: 1 },
    { productId: 'p-2', name: 'Oat Milk', unitPriceCents: 499, quantity: 3 },
  ],
  delivery: { driverId: 'drv-1', status: 'picked_up', assignedAt: clock(18, 5), pickedUpAt: clock(18, 20), deliveredAt: null },
};
const DRIVER = { lat: 43.6426, lng: -79.3871 };
const DROPOFF = { lat: 43.6525, lng: -79.3832 };
const located = (secondsAgo: number) => ({ ...DRIVER, recordedAt: new Date(mockNow - secondsAgo * 1000).toISOString() });

const clients: QueryClient[] = [];
const unmounts: (() => Promise<void>)[] = [];
const onClose = jest.fn();
let currentClient: QueryClient;

async function render() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  clients.push(client);
  currentClient = client;
  const wrapper = ({ children }: { children: ReactNode }): ReactElement => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const hook = await renderHook(() => useTrackOrder({ orderId: 'o-1', onClose }), wrapper);
  unmounts.push(hook.unmount);
  return hook;
}
// The order is read first and the driver's name and position after it, so wait until nothing is
// fetching any more (twice in a row) instead of sleeping a fixed time, which breaks under load
const flush = async () => {
  let quiet = 0;
  for (let i = 0; i < 200 && quiet < 2; i++) {
    await act(async () => {
      await new Promise<void>(resolve => setTimeout(resolve, 5));
    });
    quiet = currentClient.isFetching() === 0 ? quiet + 1 : 0;
  }
};

afterEach(async () => {
  for (const unmount of unmounts.splice(0)) {
    await unmount();
  }
  clients.splice(0).forEach(client => client.clear());
});
beforeEach(() => {
  jest.clearAllMocks();
  mockNow = new Date(2026, 11, 16, 18, 30, 0).getTime();
  mockGetOrder.mockResolvedValue(ORDER);
  mockGetName.mockResolvedValue('Sam T.');
  mockGetDropoff.mockResolvedValue(DROPOFF);
  mockGetLocation.mockResolvedValue(located(4));
});

describe('useTrackOrder: states', () => {
  it('is loading, then ready', async () => {
    let release!: (value: OrderDetailData) => void;
    mockGetOrder.mockImplementation(() => new Promise<OrderDetailData>(r => (release = r)));
    const { result } = await render();
    expect(result.current.status).toBe('loading');
    await act(async () => release(ORDER));
    await flush();
    expect(result.current.status).toBe('ready');
  });

  it('is notFound when the order cannot be read, and an error when loading fails', async () => {
    mockGetOrder.mockResolvedValue(null);
    const missing = await render();
    await flush();
    expect(missing.result.current.status).toBe('notFound');
    mockGetOrder.mockRejectedValue(new Error('offline'));
    const failed = await render();
    await flush();
    expect(failed.result.current.status).toBe('error');
  });
});

describe('useTrackOrder: a fresh position', () => {
  it('shows where the driver is, "Updated n s ago", and the ETA', async () => {
    const { result } = await render();
    await flush();
    expect(result.current.driver).toEqual(DRIVER);
    expect(result.current.dropoff).toEqual(DROPOFF);
    expect(result.current.stale).toBe(false);
    expect(result.current.chip).toBe('Updated 4 s ago');
    expect(result.current.etaLabel).toBe('Arriving in');
    expect(result.current.eta).toBe(`${etaMinutes(DRIVER, DROPOFF)} min`);
  });

  it('is still fresh just under the stale limit and stale at it', async () => {
    mockGetLocation.mockResolvedValue(located(59));
    const fresh = await render();
    await flush();
    expect(fresh.result.current.stale).toBe(false);
    mockGetLocation.mockResolvedValue(located(61));
    const old = await render();
    await flush();
    expect(old.result.current.stale).toBe(true);
  });
});

describe('useTrackOrder: a stale position', () => {
  it('says "Last seen n min ago", marks it stale and the arrival as possibly late', async () => {
    mockGetLocation.mockResolvedValue(located(150));
    const { result } = await render();
    await flush();
    expect(result.current.stale).toBe(true);
    expect(result.current.chip).toBe('Last seen 2 min ago');
    expect(result.current.etaLabel).toBe('Estimated arrival (may be late)');
    expect(result.current.driver).toEqual(DRIVER);
  });

  it('turns stale by itself as the clock moves on, with no new data', async () => {
    const { result } = await render();
    await flush();
    expect(result.current.stale).toBe(false);
    mockNow += 70_000;
    await act(async () => mockTick());
    expect(result.current.stale).toBe(true);
    expect(result.current.chip).toBe('Last seen 1 min ago');
  });
});

describe('useTrackOrder: no position', () => {
  it('waits for the driver when none has been sent yet', async () => {
    mockGetLocation.mockResolvedValue(null);
    const { result } = await render();
    await flush();
    expect(result.current.driver).toBeNull();
    expect(result.current.chip).toBe('Waiting for the driver’s location');
    expect(result.current.eta).toBe('—');
    expect(result.current.stale).toBe(false);
  });

  it('draws no driver before the order is picked up, even if a row exists', async () => {
    mockGetOrder.mockResolvedValue({ ...ORDER, delivery: { ...ORDER.delivery, status: 'assigned', pickedUpAt: null } });
    const { result } = await render();
    await flush();
    expect(result.current.driver).toBeNull();
    expect(result.current.badgeStatus).toBe('assigned');
  });

  it('has an ETA of "—" but still shows the driver when the drop-off position is unknown', async () => {
    mockGetDropoff.mockResolvedValue(null);
    const { result } = await render();
    await flush();
    expect(result.current.driver).toEqual(DRIVER);
    expect(result.current.dropoff).toBeNull();
    expect(result.current.eta).toBe('—');
  });

  it('does not look up a driver for an order that has none yet', async () => {
    mockGetOrder.mockResolvedValue({ ...ORDER, delivery: null });
    const { result } = await render();
    await flush();
    expect(mockGetLocation).not.toHaveBeenCalled();
    expect(mockGetName).not.toHaveBeenCalled();
    expect(result.current.driverTitle).toBe('Your driver');
  });
});

describe('useTrackOrder: the sheet', () => {
  it('names the driver, the order and the timeline times', async () => {
    const { result } = await render();
    await flush();
    expect(result.current.driverTitle).toBe('Sam T. is your driver');
    expect(result.current.driverInitials).toBe('ST');
    expect(result.current.orderLine).toBe('Order QD-1044 · 4 items');
    expect(result.current.badgeStatus).toBe('picked_up');
    expect(result.current.times).toEqual({ confirmed: '6:01 pm', assigned: '6:05 pm', picked_up: '6:20 pm', delivered: '' });
  });

  it('has no initials when the driver name is not known', async () => {
    mockGetName.mockResolvedValue(null);
    const { result } = await render();
    await flush();
    expect(result.current.driverTitle).toBe('Your driver');
    expect(result.current.driverInitials).toBe('');
  });
});

describe('useTrackOrder: live updates and closing', () => {
  it("listens to this order's delivery and this driver's position", async () => {
    await render();
    await flush();
    const calls = mockUseRealtime.mock.calls.map(c => c[0] as { table: string; filter: string; enabled?: boolean });
    expect(calls).toContainEqual(expect.objectContaining({ table: 'deliveries', filter: 'order_id=eq.o-1' }));
    expect(calls).toContainEqual(
      expect.objectContaining({ table: 'driver_locations', filter: 'driver_id=eq.drv-1', enabled: true }),
    );
  });

  it('does not listen for a position until there is a driver', async () => {
    mockGetOrder.mockResolvedValue({ ...ORDER, delivery: null });
    await render();
    await flush();
    const positionCalls = mockUseRealtime.mock.calls.map(c => c[0]).filter(o => o.table === 'driver_locations');
    expect(positionCalls.every(o => o.enabled === false)).toBe(true);
  });

  it('closes once the order is delivered, and not before', async () => {
    const { result } = await render();
    await flush();
    expect(onClose).not.toHaveBeenCalled();
    mockGetOrder.mockResolvedValue({ ...ORDER, delivery: { ...ORDER.delivery, status: 'delivered', deliveredAt: clock(18, 29) } });
    await act(async () => {
      await result.current.retry();
    });
    await flush();
    expect(onClose).toHaveBeenCalled();
  });
});
