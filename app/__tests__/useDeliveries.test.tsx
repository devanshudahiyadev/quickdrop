import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement, ReactNode } from 'react';
import { Linking } from 'react-native';
import { act } from 'react-test-renderer';
import { useDeliveries } from '@/features/driver/Deliveries/hooks/useDeliveries';
import type { DriverDelivery } from '@/types/models';
import { renderHook } from './support/renderHook';

const mockGetMyDeliveries = jest.fn();
const mockUseRealtime = jest.fn();
let mockPermission: 'granted' | 'denied' | 'unknown' = 'granted';
let mockProfile: { id: string; fullName: string } | null = { id: 'drv-1', fullName: 'Sam Taylor' };

jest.mock('@/api/deliveries.api', () => ({ getMyDeliveries: () => mockGetMyDeliveries() }));
jest.mock('@/hooks/useRealtime', () => ({ useRealtime: (o: unknown) => mockUseRealtime(o) }));
jest.mock('@/hooks/usePushPermission', () => ({ usePushPermission: () => mockPermission }));
jest.mock('@/hooks/useSession', () => ({ useSession: () => ({ profile: mockProfile }) }));

const secondsAgo = (s: number) => new Date(Date.now() - s * 1000).toISOString();
const delivery = (over: Partial<DriverDelivery>): DriverDelivery => ({
  id: 'd-1',
  number: 'QD-1045',
  status: 'assigned',
  address: '220 King St W',
  customer: 'Maya R.',
  itemCount: 2,
  assignedAt: secondsAgo(600),
  deliveredAt: null,
  ...over,
});

const clients: QueryClient[] = [];
const unmounts: (() => Promise<void>)[] = [];

async function render(options: Parameters<typeof useDeliveries>[0] = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  clients.push(client);
  const wrapper = ({ children }: { children: ReactNode }): ReactElement => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const hook = await renderHook(() => useDeliveries(options), wrapper);
  unmounts.push(hook.unmount);
  return hook;
}
const wait = (ms: number) =>
  act(async () => {
    await new Promise<void>(resolve => setTimeout(resolve, ms));
  });
const flush = () => wait(5);

afterEach(async () => {
  // One at a time: overlapping act() calls break React's act state for the tests after them
  for (const unmount of unmounts.splice(0)) {
    await unmount();
  }
  clients.splice(0).forEach(client => client.clear());
});
beforeEach(() => {
  jest.clearAllMocks();
  mockProfile = { id: 'drv-1', fullName: 'Sam Taylor' };
  mockPermission = 'granted';
  mockGetMyDeliveries.mockResolvedValue([
    delivery({ id: 'a-old', number: 'QD-1041', assignedAt: secondsAgo(3000) }),
    delivery({ id: 'a-new', number: 'QD-1045', assignedAt: secondsAgo(10) }),
    delivery({ id: 'p-1', number: 'QD-1039', status: 'picked_up', assignedAt: secondsAgo(4000) }),
    delivery({ id: 'done-today', number: 'QD-1030', status: 'delivered', deliveredAt: new Date().toISOString() }),
    delivery({
      id: 'done-old', number: 'QD-1020', status: 'delivered',
      deliveredAt: new Date(Date.now() - 3 * 86_400_000).toISOString(),
    }),
  ]);
});

describe('useDeliveries', () => {
  it('is loading until the deliveries arrive', async () => {
    let release!: (value: DriverDelivery[]) => void;
    mockGetMyDeliveries.mockImplementation(() => new Promise<DriverDelivery[]>(r => (release = r)));
    const { result } = await render();
    expect(result.current.status).toBe('loading');
    await act(async () => release([delivery({})]));
    await flush();
    expect(result.current.status).toBe('ready');
  });

  it('lists Active with the one in progress first, then the newest assignment', async () => {
    const { result } = await render();
    await flush();
    expect(result.current.segment).toBe('active');
    expect(result.current.cards.map(c => c.delivery.id)).toEqual(['p-1', 'a-new', 'a-old']);
  });

  it('gives only the first active card the primary action', async () => {
    const { result } = await render();
    await flush();
    expect(result.current.cards.map(c => c.primary)).toEqual([true, false, false]);
  });

  it('tags a delivery assigned in the last minute as New, and only an assigned one', async () => {
    const { result } = await render();
    await flush();
    expect(result.current.cards.map(c => c.isNew)).toEqual([false, true, false]);
  });

  it('removes the New tag by itself when the minute runs out', async () => {
    mockGetMyDeliveries.mockResolvedValue([delivery({ id: 'soon', assignedAt: secondsAgo(59.9) })]);
    const { result } = await render();
    await flush();
    expect(result.current.cards[0].isNew).toBe(true);
    await wait(250);
    expect(result.current.cards[0].isNew).toBe(false);
  });

  it('shows only deliveries finished today under Done, with no primary action', async () => {
    const { result } = await render();
    await flush();
    await act(async () => result.current.setSegment('done'));
    expect(result.current.cards.map(c => c.delivery.id)).toEqual(['done-today']);
    expect(result.current.cards[0].primary).toBe(false);
  });

  it('counts the tabs', async () => {
    const { result } = await render();
    await flush();
    expect(result.current.counts).toEqual({ active: 3, done: 1 });
  });

  it('is empty when there is nothing active or done today', async () => {
    mockGetMyDeliveries.mockResolvedValue([]);
    const { result } = await render();
    await flush();
    expect(result.current.status).toBe('empty');
  });

  it('is an error when loading fails, and Try Again refetches', async () => {
    mockGetMyDeliveries.mockRejectedValueOnce(new Error('offline'));
    const { result } = await render();
    await flush();
    expect(result.current.status).toBe('error');
    await act(async () => {
      await result.current.retry();
    });
    await flush();
    expect(result.current.status).toBe('ready');
  });

  it("listens to this driver's deliveries only", async () => {
    await render();
    expect(mockUseRealtime).toHaveBeenCalledWith(
      expect.objectContaining({ table: 'deliveries', filter: 'driver_id=eq.drv-1', enabled: true }),
    );
  });

  it('does not listen until the profile is known', async () => {
    mockProfile = null;
    await render();
    expect(mockUseRealtime).toHaveBeenCalledWith(expect.objectContaining({ enabled: false }));
  });

  it('shows the driver in the subtitle', async () => {
    const { result } = await render();
    expect(result.current.subtitle).toBe('Online · Sam T.');
  });

  it('shows the delivered banner once, until it is dismissed', async () => {
    const { result } = await render({ deliveredNumber: 'QD-1045' });
    expect(result.current.justDelivered).toBe('QD-1045');
    await act(async () => result.current.dismissDelivered());
    expect(result.current.justDelivered).toBeNull();
  });

  it('has no banner without a delivered order', async () => {
    const { result } = await render();
    expect(result.current.justDelivered).toBeNull();
  });
});

describe('useDeliveries: notifications', () => {
  it('flags denied notifications, and nothing else', async () => {
    mockPermission = 'denied';
    const denied = await render();
    expect(denied.result.current.notificationsDenied).toBe(true);
    mockPermission = 'granted';
    const granted = await render();
    expect(granted.result.current.notificationsDenied).toBe(false);
    mockPermission = 'unknown';
    const unknown = await render();
    expect(unknown.result.current.notificationsDenied).toBe(false);
  });

  it('opens the system settings', async () => {
    const spy = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    const { result } = await render();
    result.current.openSettings();
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });
});
