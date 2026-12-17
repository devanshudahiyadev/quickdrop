import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement, ReactNode } from 'react';
import { Alert } from 'react-native';
import type { AlertButton } from 'react-native';
import { act } from 'react-test-renderer';
import { ApiError } from '@/api/errors';
import { useOrderDetail } from '@/features/orders/OrderDetail/hooks/useOrderDetail';
import type { OrderDetailData } from '@/types/models';
import { renderHook } from './support/renderHook';

const mockGetOrder = jest.fn();
const mockCancelOrder = jest.fn();
const mockUseRealtime = jest.fn();

jest.mock('@/api/orders.api', () => ({
  getOrder: (id: string) => mockGetOrder(id),
  cancelOrder: (id: string) => mockCancelOrder(id),
}));
jest.mock('@/hooks/useRealtime', () => ({ useRealtime: (o: unknown) => mockUseRealtime(o) }));

const BASE: OrderDetailData = {
  id: 'o-1',
  number: 1044,
  status: 'paid',
  subtotalCents: 2000,
  deliveryFeeCents: 199,
  taxCents: 286,
  totalCents: 2485,
  createdAt: new Date(2026, 11, 16, 18, 12).toISOString(),
  paidAt: new Date(2026, 11, 16, 18, 12).toISOString(),
  cancelledAt: null,
  items: [
    { productId: 'p-1', name: 'Bananas', unitPriceCents: 240, quantity: 2 },
    { productId: 'p-2', name: 'Oat Milk', unitPriceCents: 499, quantity: 1 },
  ],
  delivery: null,
};
const withDelivery = (
  status: 'assigned' | 'picked_up' | 'delivered',
  over: Partial<OrderDetailData> = {},
): OrderDetailData => ({
  ...BASE,
  ...over,
  delivery: {
    driverId: 'drv-1',
    status,
    assignedAt: new Date(2026, 11, 16, 18, 13).toISOString(),
    pickedUpAt: status === 'assigned' ? null : new Date(2026, 11, 16, 18, 24).toISOString(),
    deliveredAt: status === 'delivered' ? new Date(2026, 11, 16, 18, 39).toISOString() : null,
  },
});

const clients: QueryClient[] = [];
const unmounts: (() => Promise<void>)[] = [];
const onTrack = jest.fn();

async function render() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  clients.push(client);
  const wrapper = ({ children }: { children: ReactNode }): ReactElement => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const hook = await renderHook(() => useOrderDetail({ orderId: 'o-1', onTrack }), wrapper);
  unmounts.push(hook.unmount);
  return hook;
}
const flush = () =>
  act(async () => {
    await new Promise<void>(resolve => setTimeout(resolve, 5));
  });

// Taps a button of the confirm dialog the hook opened
async function tapConfirm(label: string) {
  const buttons = (Alert.alert as jest.Mock).mock.calls.at(-1)?.[2] as AlertButton[];
  const button = buttons.find(b => b.text === label);
  await act(async () => button?.onPress?.());
  await flush();
}

afterEach(async () => {
  await Promise.all(unmounts.splice(0).map(unmount => unmount()));
  clients.splice(0).forEach(client => client.clear());
});
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  mockGetOrder.mockResolvedValue(withDelivery('assigned'));
  mockCancelOrder.mockResolvedValue(undefined);
});

describe('useOrderDetail: states', () => {
  it('is loading, then ready', async () => {
    let release!: (value: OrderDetailData) => void;
    mockGetOrder.mockImplementation(() => new Promise<OrderDetailData>(r => (release = r)));
    const { result } = await render();
    expect(result.current.status).toBe('loading');
    await act(async () => release(BASE));
    await flush();
    expect(result.current.status).toBe('ready');
  });

  it('is notFound when the order cannot be read', async () => {
    mockGetOrder.mockResolvedValue(null);
    const { result } = await render();
    await flush();
    expect(result.current.status).toBe('notFound');
  });

  it('is an error when loading fails', async () => {
    mockGetOrder.mockRejectedValue(new Error('offline'));
    const { result } = await render();
    await flush();
    expect(result.current.status).toBe('error');
  });

  it('listens to the order and its delivery', async () => {
    await render();
    const calls = mockUseRealtime.mock.calls.map(c => c[0] as { table: string; filter: string });
    expect(calls).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ table: 'orders', filter: 'id=eq.o-1' }),
        expect.objectContaining({ table: 'deliveries', filter: 'order_id=eq.o-1' }),
      ]),
    );
  });
});

describe('useOrderDetail: what it shows', () => {
  it('titles the screen with the order number and shows the driver status', async () => {
    const { result } = await render();
    await flush();
    expect(result.current.title).toBe('Order QD-1044');
    expect(result.current.badgeStatus).toBe('assigned');
    expect(result.current.headline).toBe('Driver assigned');
  });

  it('gives each timeline step its time and leaves later ones empty', async () => {
    const { result } = await render();
    await flush();
    expect(result.current.times).toEqual({
      confirmed: '6:12 pm',
      assigned: '6:13 pm',
      picked_up: '',
      delivered: '',
    });
  });

  it('lists the items with line amounts and a summary that adds up to the server total', async () => {
    const { result } = await render();
    await flush();
    expect(result.current.items).toEqual([
      { id: 'p-1', label: '2 × Bananas', amountCents: 480 },
      { id: 'p-2', label: '1 × Oat Milk', amountCents: 499 },
    ]);
    expect(result.current.summaryLines).toEqual([
      { label: 'Items (3)', amountCents: 2000 },
      { label: 'Delivery', amountCents: 199 },
      { label: 'Tax (13% HST)', amountCents: 286 },
    ]);
    expect(result.current.totalCents).toBe(2485);
    expect(result.current.totalLabel).toBe('Paid');
  });

  it('can cancel only before pickup', async () => {
    const { result } = await render();
    await flush();
    expect(result.current.canCancel).toBe(true);
    expect(result.current.canTrack).toBe(false);
  });

  it('offers Track Driver, and no cancel, once picked up', async () => {
    mockGetOrder.mockResolvedValue(withDelivery('picked_up'));
    const { result } = await render();
    await flush();
    expect(result.current.canCancel).toBe(false);
    expect(result.current.canTrack).toBe(true);
    result.current.track();
    expect(onTrack).toHaveBeenCalledTimes(1);
  });

  it('offers neither once delivered', async () => {
    mockGetOrder.mockResolvedValue(withDelivery('delivered'));
    const { result } = await render();
    await flush();
    expect(result.current.canCancel).toBe(false);
    expect(result.current.canTrack).toBe(false);
  });

  it('shows the refund amount for a cancelled paid order', async () => {
    mockGetOrder.mockResolvedValue({ ...BASE, status: 'cancelled', cancelledAt: BASE.paidAt });
    const { result } = await render();
    await flush();
    expect(result.current.alert).toEqual({
      tone: 'success',
      title: 'Order cancelled',
      message: '$24.85 is on its way back to your card. Refunds take 5–10 business days to show.',
    });
    expect(result.current.cancelNote).toBeUndefined();
  });

  it('says no money was taken for a cancelled order that was never paid', async () => {
    mockGetOrder.mockResolvedValue({ ...BASE, status: 'cancelled', paidAt: null });
    const { result } = await render();
    await flush();
    expect(result.current.alert?.message).toBe('No money was taken.');
    expect(result.current.cancelNote).toBe('No money was taken');
    expect(result.current.totalLabel).toBe('Total');
  });
});

describe('useOrderDetail: cancel', () => {
  it('asks first, and does nothing when the customer keeps the order', async () => {
    const { result } = await render();
    await flush();
    await act(async () => result.current.cancel());
    expect(Alert.alert).toHaveBeenCalledTimes(1);
    expect(mockCancelOrder).not.toHaveBeenCalled();
  });

  it('cancels after the confirm, then reloads the order', async () => {
    const { result } = await render();
    await flush();
    await act(async () => result.current.cancel());
    mockGetOrder.mockResolvedValue({ ...BASE, status: 'cancelled' });
    await tapConfirm('Cancel Order');
    expect(mockCancelOrder).toHaveBeenCalledWith('o-1');
    expect(mockGetOrder).toHaveBeenCalledTimes(2);
    expect(result.current.badgeStatus).toBe('cancelled');
    expect(result.current.alert?.tone).toBe('success');
    expect(result.current.canCancel).toBe(false);
  });

  it("shows the server's message on a 409 and reloads", async () => {
    mockCancelOrder.mockRejectedValue(
      new ApiError('order_changed', 'The order changed while cancelling. Check its status and try again.'),
    );
    const { result } = await render();
    await flush();
    await act(async () => result.current.cancel());
    await tapConfirm('Cancel Order');
    expect(result.current.alert).toEqual({
      tone: 'danger',
      title: "Couldn't cancel",
      message: 'The order changed while cancelling. Check its status and try again.',
    });
    expect(mockGetOrder).toHaveBeenCalledTimes(2);
  });

  it('shows a generic message when the failure has no server message', async () => {
    mockCancelOrder.mockRejectedValue(new Error('boom'));
    const { result } = await render();
    await flush();
    await act(async () => result.current.cancel());
    await tapConfirm('Cancel Order');
    expect(result.current.alert?.message).toBe('Something went wrong. Please try again.');
  });

  it('blocks a second cancel while one is in flight', async () => {
    let release!: () => void;
    mockCancelOrder.mockImplementation(() => new Promise<void>(r => (release = r)));
    const { result } = await render();
    await flush();
    await act(async () => result.current.cancel());
    await tapConfirm('Cancel Order');
    expect(result.current.cancelling).toBe(true);
    await act(async () => result.current.cancel());
    expect(Alert.alert).toHaveBeenCalledTimes(1);
    await act(async () => release());
    await flush();
    expect(result.current.cancelling).toBe(false);
  });
});
