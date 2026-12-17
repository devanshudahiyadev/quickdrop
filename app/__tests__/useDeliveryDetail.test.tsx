import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement, ReactNode } from 'react';
import { act } from 'react-test-renderer';
import { ApiError } from '@/api/errors';
import { useDeliveryDetail } from '@/features/driver/DeliveryDetail/hooks/useDeliveryDetail';
import type { DeliveryDetailData } from '@/types/models';
import { DELIVERY_ERRORS } from '@/utils/constant';
import { renderHook } from './support/renderHook';

const mockGetDelivery = jest.fn();
const mockAdvance = jest.fn();
const mockUseRealtime = jest.fn();

jest.mock('@/api/deliveries.api', () => ({
  getDelivery: (id: string) => mockGetDelivery(id),
  advance: (id: string, to: string) => mockAdvance(id, to),
}));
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
