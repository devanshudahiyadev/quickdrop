import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement, ReactNode } from 'react';
import { act } from 'react-test-renderer';
import { useLocationSharing } from '@/hooks/useLocationSharing';
import type { DriverDelivery } from '@/types/models';
import { renderHook } from './support/renderHook';

const mockGetMyDeliveries = jest.fn();
const mockStart = jest.fn();
const mockStop = jest.fn();
jest.mock('@/api/deliveries.api', () => ({ getMyDeliveries: () => mockGetMyDeliveries() }));
jest.mock('@/lib/location', () => ({
  startSharing: (...a: unknown[]) => mockStart(...a),
  stopSharing: () => mockStop(),
}));

const delivery = (id: string, status: DriverDelivery['status']): DriverDelivery => ({
  id, number: `QD-${id}`, status, address: 'x', customer: 'Maya R.', itemCount: 1,
  assignedAt: '2026-12-16T18:00:00Z', deliveredAt: null,
});

const clients: QueryClient[] = [];
const unmounts: (() => Promise<void>)[] = [];
async function render() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  clients.push(client);
  const wrapper = ({ children }: { children: ReactNode }): ReactElement => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const hook = await renderHook(() => useLocationSharing(), wrapper);
  unmounts.push(hook.unmount);
  return { ...hook, client };
}
const flush = () => act(async () => { await new Promise<void>(resolve => setTimeout(resolve, 5)); });

afterEach(async () => {
  for (const unmount of unmounts.splice(0)) {
    await unmount();
  }
  clients.splice(0).forEach(client => client.clear());
});
beforeEach(() => {
  jest.clearAllMocks();
  mockStart.mockResolvedValue('started');
  mockStop.mockResolvedValue(undefined);
});

describe('useLocationSharing', () => {
  it('does nothing until the deliveries are known', async () => {
    mockGetMyDeliveries.mockImplementation(() => new Promise(() => {}));
    await render();
    await flush();
    expect(mockStart).not.toHaveBeenCalled();
    expect(mockStop).not.toHaveBeenCalled();
  });

  it('resumes sharing, silently, when a delivery is already picked up', async () => {
    mockGetMyDeliveries.mockResolvedValue([delivery('a', 'assigned'), delivery('b', 'picked_up')]);
    await render();
    await flush();
    // No explainer is passed, so it can never prompt at app start
    expect(mockStart).toHaveBeenCalledWith();
    expect(mockStop).not.toHaveBeenCalled();
  });

  it('stops sharing when no delivery is picked up', async () => {
    mockGetMyDeliveries.mockResolvedValue([delivery('a', 'assigned'), delivery('c', 'delivered')]);
    await render();
    await flush();
    expect(mockStop).toHaveBeenCalledTimes(1);
    expect(mockStart).not.toHaveBeenCalled();
  });

  it('stops after the last picked-up delivery is delivered', async () => {
    mockGetMyDeliveries.mockResolvedValue([delivery('b', 'picked_up')]);
    const { client } = await render();
    await flush();
    expect(mockStart).toHaveBeenCalledTimes(1);
    mockGetMyDeliveries.mockResolvedValue([delivery('b', 'delivered')]);
    await act(async () => {
      await client.invalidateQueries({ queryKey: ['deliveries'] });
    });
    await flush();
    expect(mockStop).toHaveBeenCalledTimes(1);
  });

  it('keeps sharing when one of two picked-up deliveries is delivered', async () => {
    mockGetMyDeliveries.mockResolvedValue([delivery('a', 'picked_up'), delivery('b', 'picked_up')]);
    const { client } = await render();
    await flush();
    mockGetMyDeliveries.mockResolvedValue([delivery('a', 'delivered'), delivery('b', 'picked_up')]);
    await act(async () => {
      await client.invalidateQueries({ queryKey: ['deliveries'] });
    });
    await flush();
    expect(mockStop).not.toHaveBeenCalled();
  });

  it('survives a failing start or stop', async () => {
    mockStart.mockRejectedValue(new Error('x'));
    mockGetMyDeliveries.mockResolvedValue([delivery('b', 'picked_up')]);
    await render();
    await flush();
    expect(mockStart).toHaveBeenCalled();
  });
});
