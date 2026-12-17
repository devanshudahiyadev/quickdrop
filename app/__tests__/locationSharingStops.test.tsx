// Delivery Detail and the Deliveries tab share one query cache: marking the last picked-up
// delivery delivered from the detail screen must end location sharing.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement, ReactNode } from 'react';
import { act } from 'react-test-renderer';
import { useDeliveryDetail } from '@/features/driver/DeliveryDetail/hooks/useDeliveryDetail';
import { useLocationSharing } from '@/hooks/useLocationSharing';
import type { DriverDelivery } from '@/types/models';
import { renderHook } from './support/renderHook';

const mockGetMyDeliveries = jest.fn();
const mockGetDelivery = jest.fn();
const mockAdvance = jest.fn();
const mockStart = jest.fn();
const mockStop = jest.fn();
jest.mock('@/api/deliveries.api', () => ({
  getMyDeliveries: () => mockGetMyDeliveries(),
  getDelivery: (id: string) => mockGetDelivery(id),
  advance: (id: string, to: string) => mockAdvance(id, to),
}));
jest.mock('@/lib/location', () => ({
  startSharing: (...a: unknown[]) => mockStart(...a),
  stopSharing: () => mockStop(),
}));
jest.mock('@/hooks/useIsTracking', () => ({ useIsTracking: () => true }));
jest.mock('@/hooks/useRealtime', () => ({ useRealtime: () => undefined }));

const row = (id: string, status: DriverDelivery['status']): DriverDelivery => ({
  id, number: `QD-${id}`, status, address: 'x', customer: 'Maya R.', itemCount: 1,
  assignedAt: '2026-12-16T18:00:00Z', deliveredAt: null,
});
const detail = (id: string) => ({ ...row(id, 'picked_up'), items: [], dropoff: null });

const flush = () => act(async () => { await new Promise<void>(resolve => setTimeout(resolve, 5)); });
const unmounts: (() => Promise<void>)[] = [];
const clients: QueryClient[] = [];

// The tab hook and the detail hook, mounted together on one client (the detail screen sits on top of the tab)
async function mountBoth(deliveries: DriverDelivery[]) {
  mockGetMyDeliveries.mockResolvedValue(deliveries);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  clients.push(client);
  const wrapper = ({ children }: { children: ReactNode }): ReactElement => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const tab = await renderHook(() => useLocationSharing(), wrapper);
  const screen = await renderHook(() => useDeliveryDetail({ deliveryId: 'a', onDelivered: () => undefined }), wrapper);
  unmounts.push(tab.unmount, screen.unmount);
  await flush();
  return screen;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockStart.mockResolvedValue('started');
  mockStop.mockResolvedValue(undefined);
  mockGetDelivery.mockResolvedValue(detail('a'));
  mockAdvance.mockResolvedValue(undefined);
});
afterEach(async () => {
  for (const unmount of unmounts.splice(0)) {
    await unmount();
  }
  clients.splice(0).forEach(client => client.clear());
});

describe('sharing stops from Delivery Detail', () => {
  it('stops when the last picked-up delivery is marked delivered', async () => {
    const screen = await mountBoth([row('a', 'picked_up')]);
    expect(mockStop).not.toHaveBeenCalled();
    mockGetMyDeliveries.mockResolvedValue([row('a', 'delivered')]);
    await act(async () => screen.result.current.onAdvance());
    await flush();
    expect(mockAdvance).toHaveBeenCalledWith('a', 'delivered');
    expect(mockStop).toHaveBeenCalledTimes(1);
  });

  it('keeps sharing while another delivery is still picked up', async () => {
    const screen = await mountBoth([row('a', 'picked_up'), row('b', 'picked_up')]);
    mockGetMyDeliveries.mockResolvedValue([row('a', 'delivered'), row('b', 'picked_up')]);
    await act(async () => screen.result.current.onAdvance());
    await flush();
    expect(mockAdvance).toHaveBeenCalledWith('a', 'delivered');
    expect(mockStop).not.toHaveBeenCalled();
  });
});
