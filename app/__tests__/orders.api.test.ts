import { ApiError } from '@/api/errors';
import { cancelOrder, getMyOrders, getOrder, getOrderStatus } from '@/api/orders.api';

const mockMaybeSingle = jest.fn();
const mockOrder = jest.fn();
const mockEq = jest.fn((..._a: unknown[]) => ({ maybeSingle: mockMaybeSingle }));
const mockSelect = jest.fn((..._a: unknown[]) => ({ eq: mockEq, order: mockOrder }));
const mockFrom = jest.fn((..._a: unknown[]) => ({ select: mockSelect }));
const mockInvoke = jest.fn();
jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: (...a: unknown[]) => mockFrom(...a),
    functions: { invoke: (...a: unknown[]) => mockInvoke(...a) },
  },
}));

beforeEach(() => jest.clearAllMocks());

describe('getOrderStatus', () => {
  it('reads only the status of the one order', async () => {
    mockMaybeSingle.mockResolvedValue({ data: { status: 'paid' }, error: null });
    expect(await getOrderStatus('o-1')).toBe('paid');
    expect(mockFrom).toHaveBeenCalledWith('orders');
    expect(mockSelect).toHaveBeenCalledWith('status');
    expect(mockEq).toHaveBeenCalledWith('id', 'o-1');
  });

  it('is null when the order cannot be read', async () => {
    mockMaybeSingle.mockResolvedValue({ data: null, error: null });
    expect(await getOrderStatus('o-1')).toBeNull();
  });

  it('throws on a server error', async () => {
    mockMaybeSingle.mockResolvedValue({ data: null, error: { message: 'JWT expired' } });
    await expect(getOrderStatus('o-1')).rejects.toThrow('JWT expired');
  });
});

const DELIVERY = {
  driver_id: 'drv-1',
  status: 'assigned',
  assigned_at: '2026-12-16T18:13:00Z',
  picked_up_at: null,
  delivered_at: null,
};

describe('getMyOrders', () => {
  it('reads the orders with their delivery, newest first, and maps them', async () => {
    mockOrder.mockResolvedValue({
      data: [
        {
          id: 'o-1',
          number: 1044,
          status: 'paid',
          total_cents: 2200,
          created_at: '2026-12-16T18:12:00Z',
          deliveries: DELIVERY,
          order_items: [{ quantity: 2 }, { quantity: 1 }],
        },
        {
          id: 'o-2',
          number: 1039,
          status: 'cancelled',
          total_cents: 900,
          created_at: '2026-12-15T10:00:00Z',
          deliveries: null,
          order_items: null,
        },
      ],
      error: null,
    });
    const orders = await getMyOrders();
    expect(mockFrom).toHaveBeenCalledWith('orders');
    expect(mockSelect).toHaveBeenCalledWith('*, deliveries(*), order_items(quantity)');
    expect(mockOrder).toHaveBeenCalledWith('created_at', { ascending: false });
    expect(orders[0]).toEqual({
      id: 'o-1',
      number: 1044,
      status: 'paid',
      totalCents: 2200,
      itemCount: 3,
      createdAt: '2026-12-16T18:12:00Z',
      delivery: {
        driverId: 'drv-1',
        status: 'assigned',
        assignedAt: '2026-12-16T18:13:00Z',
        pickedUpAt: null,
        deliveredAt: null,
      },
    });
    expect(orders[1].delivery).toBeNull();
    expect(orders[1].itemCount).toBe(0);
  });

  it('accepts the delivery as a one-item list', async () => {
    mockOrder.mockResolvedValue({
      data: [
        {
          id: 'o-1', number: 1, status: 'paid', total_cents: 1, created_at: 'x',
          deliveries: [DELIVERY], order_items: [],
        },
      ],
      error: null,
    });
    expect((await getMyOrders())[0].delivery?.status).toBe('assigned');
  });

  it('is an empty list when there is no data', async () => {
    mockOrder.mockResolvedValue({ data: null, error: null });
    expect(await getMyOrders()).toEqual([]);
  });

  it('throws on a server error', async () => {
    mockOrder.mockResolvedValue({ data: null, error: { message: 'JWT expired' } });
    await expect(getMyOrders()).rejects.toThrow('JWT expired');
  });
});

describe('getOrder', () => {
  it('reads one order with its items and delivery', async () => {
    mockMaybeSingle.mockResolvedValue({
      data: {
        id: 'o-1', number: 1044, status: 'paid',
        subtotal_cents: 2000, delivery_fee_cents: 199, tax_cents: 286, total_cents: 2485,
        created_at: '2026-12-16T18:12:00Z', paid_at: '2026-12-16T18:12:30Z', cancelled_at: null,
        deliveries: null,
        order_items: [{ product_id: 'p-1', name: 'Bananas', unit_price_cents: 240, quantity: 2 }],
      },
      error: null,
    });
    const order = await getOrder('o-1');
    expect(mockSelect).toHaveBeenCalledWith('*, order_items(*), deliveries(*)');
    expect(mockEq).toHaveBeenCalledWith('id', 'o-1');
    expect(order?.totalCents).toBe(2485);
    expect(order?.paidAt).toBe('2026-12-16T18:12:30Z');
    expect(order?.items).toEqual([
      { productId: 'p-1', name: 'Bananas', unitPriceCents: 240, quantity: 2 },
    ]);
  });

  it('is null when the order cannot be read', async () => {
    mockMaybeSingle.mockResolvedValue({ data: null, error: null });
    expect(await getOrder('o-1')).toBeNull();
  });

  it('throws on a server error', async () => {
    mockMaybeSingle.mockResolvedValue({ data: null, error: { message: 'boom' } });
    await expect(getOrder('o-1')).rejects.toThrow('boom');
  });
});

describe('cancelOrder', () => {
  it('asks the cancel-order function, sending only the order id', async () => {
    mockInvoke.mockResolvedValue({ data: { status: 'cancelled' }, error: null });
    await cancelOrder('o-1');
    expect(mockInvoke).toHaveBeenCalledWith('cancel-order', { body: { orderId: 'o-1' } });
  });

  it('throws an ApiError when the call fails', async () => {
    mockInvoke.mockResolvedValue({ data: null, error: new Error('x') });
    const failure = await cancelOrder('o-1').catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(ApiError);
  });
});
