import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement, ReactNode } from 'react';
import { act } from 'react-test-renderer';
import { useOrders } from '@/features/orders/Orders/hooks/useOrders';
import type { OrderListItem } from '@/types/models';
import { renderHook } from './support/renderHook';

const mockGetMyOrders = jest.fn();
const mockUseRealtime = jest.fn();

jest.mock('@/api/orders.api', () => ({ getMyOrders: () => mockGetMyOrders() }));
jest.mock('@/hooks/useRealtime', () => ({ useRealtime: (o: unknown) => mockUseRealtime(o) }));

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
const order = (over: Partial<OrderListItem>): OrderListItem => ({
  id: 'o-1',
  number: 1044,
  status: 'paid',
  totalCents: 2485,
  itemCount: 3,
  createdAt: hoursAgo(1),
  delivery: null,
  ...over,
});
const delivery = (status: 'assigned' | 'picked_up' | 'delivered') => ({
  driverId: 'drv-1',
  status,
  assignedAt: hoursAgo(1),
  pickedUpAt: null,
  deliveredAt: null,
});

const ORDERS: OrderListItem[] = [
  order({ id: 'o-1', number: 1044, delivery: delivery('picked_up') }),
  order({ id: 'o-2', number: 1039, delivery: delivery('delivered'), createdAt: hoursAgo(30) }),
  order({ id: 'o-3', number: 1031, status: 'cancelled', createdAt: hoursAgo(100) }),
  order({ id: 'o-4', number: 1030, status: 'payment_failed', createdAt: hoursAgo(120) }),
  order({ id: 'o-5', number: 1050, status: 'pending_payment', createdAt: hoursAgo(5) }),
  order({ id: 'o-6', number: 1051, status: 'pending_payment', createdAt: new Date().toISOString() }),
];

const clients: QueryClient[] = [];
const unmounts: (() => Promise<void>)[] = [];

async function render() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  clients.push(client);
  const wrapper = ({ children }: { children: ReactNode }): ReactElement => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const hook = await renderHook(() => useOrders(), wrapper);
  unmounts.push(hook.unmount);
  return hook;
}
const flush = () =>
  act(async () => {
    await new Promise<void>(resolve => setTimeout(resolve, 5));
  });

afterEach(async () => {
  await Promise.all(unmounts.splice(0).map(unmount => unmount()));
  clients.splice(0).forEach(client => client.clear());
});
beforeEach(() => {
  jest.clearAllMocks();
  mockGetMyOrders.mockResolvedValue(ORDERS);
});

describe('useOrders', () => {
  it('is loading until the orders arrive', async () => {
    let release!: (value: OrderListItem[]) => void;
    mockGetMyOrders.mockImplementation(() => new Promise<OrderListItem[]>(r => (release = r)));
    const { result } = await render();
    expect(result.current.status).toBe('loading');
    await act(async () => release(ORDERS));
    await flush();
    expect(result.current.status).toBe('ready');
  });

  it('shows Current first: unpaid recent, paid and on the way; hides an abandoned unpaid order', async () => {
    const { result } = await render();
    await flush();
    expect(result.current.segment).toBe('current');
    expect(result.current.rows.map(r => r.number)).toEqual(['QD-1044', 'QD-1051']);
    expect(result.current.rows[0].status).toBe('picked_up');
    expect(result.current.rows[1].status).toBe('awaiting_payment');
  });

  it('puts delivered, cancelled and payment_failed under Past', async () => {
    const { result } = await render();
    await flush();
    await act(async () => result.current.setSegment('past'));
    expect(result.current.rows.map(r => r.number)).toEqual(['QD-1039', 'QD-1031', 'QD-1030']);
    expect(result.current.rows.map(r => r.status)).toEqual(['delivered', 'cancelled', 'payment_failed']);
  });

  it('counts each tab without the hidden order', async () => {
    const { result } = await render();
    await flush();
    expect(result.current.counts).toEqual({ current: 2, past: 3 });
  });

  it('is empty when there are no visible orders', async () => {
    mockGetMyOrders.mockResolvedValue([ORDERS[4]]);
    const { result } = await render();
    await flush();
    expect(result.current.status).toBe('empty');
  });

  it('is an error when loading fails, and Try Again refetches', async () => {
    mockGetMyOrders.mockRejectedValueOnce(new Error('offline'));
    const { result } = await render();
    await flush();
    expect(result.current.status).toBe('error');
    await act(async () => {
      await result.current.retry();
    });
    await flush();
    expect(result.current.status).toBe('ready');
  });

  it('listens to orders and deliveries', async () => {
    await render();
    const tables = mockUseRealtime.mock.calls.map(call => (call[0] as { table: string }).table);
    expect(tables).toEqual(expect.arrayContaining(['orders', 'deliveries']));
  });
});
