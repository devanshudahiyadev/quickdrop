import { ApiError } from '@/api/errors';
import { advance, getDelivery, getMyDeliveries } from '@/api/deliveries.api';

const mockOrder = jest.fn();
const mockOr = jest.fn((..._a: unknown[]) => ({ order: mockOrder }));
const mockMaybeSingle = jest.fn();
const mockEq = jest.fn((..._a: unknown[]) => ({ maybeSingle: mockMaybeSingle }));
const mockSelect = jest.fn((..._a: unknown[]) => ({ or: mockOr, eq: mockEq }));
const mockFrom = jest.fn((..._a: unknown[]) => ({ select: mockSelect }));
const mockRpc = jest.fn();
jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: (...a: unknown[]) => mockFrom(...a),
    rpc: (...a: unknown[]) => mockRpc(...a),
  },
}));

const ok = (data: unknown) => ({ data, error: null });

beforeEach(() => jest.clearAllMocks());

describe('getMyDeliveries', () => {
  const rows = [
    {
      id: 'd-1', status: 'assigned', assigned_at: '2026-12-16T18:00:00Z', picked_up_at: null, delivered_at: null,
      orders: { number: 1045, delivery_address: '220 King St W', order_items: [{ quantity: 1 }, { quantity: 1 }] },
    },
    {
      id: 'd-2', status: 'picked_up', assigned_at: '2026-12-16T17:00:00Z', picked_up_at: '2026-12-16T17:10:00Z', delivered_at: null,
      orders: [{ number: 1041, delivery_address: '88 Harbour St', order_items: [{ quantity: 3 }] }],
    },
    {
      id: 'd-3', status: 'assigned', assigned_at: '2026-12-16T16:00:00Z', picked_up_at: null, delivered_at: null,
      orders: null,
    },
  ];

  beforeEach(() => {
    mockOrder.mockResolvedValue(ok(rows));
    mockRpc.mockResolvedValue(ok([{ delivery_id: 'd-1', display_name: 'Maya R.', lat: 43.65, lng: -79.38 }]));
  });

  it('reads active and today-delivered deliveries with their order, newest first', async () => {
    await getMyDeliveries();
    expect(mockFrom).toHaveBeenCalledWith('deliveries');
    expect(mockSelect).toHaveBeenCalledWith(expect.stringContaining('orders(number, delivery_address, order_items(quantity))'));
    const filter = String(mockOr.mock.calls[0][0]);
    expect(filter).toContain('status.in.(assigned,picked_up)');
    expect(filter).toContain('status.eq.delivered');
    expect(filter).toContain('delivered_at.gte.');
    expect(mockOrder).toHaveBeenCalledWith('assigned_at', { ascending: false });
  });

  it('asks the server for the customers of all own deliveries', async () => {
    await getMyDeliveries();
    expect(mockRpc).toHaveBeenCalledWith('driver_delivery_drops', {});
  });

  it('maps rows, joins the display name and counts items; skips a row without an order', async () => {
    const list = await getMyDeliveries();
    expect(list).toEqual([
      {
        id: 'd-1', number: 'QD-1045', status: 'assigned', address: '220 King St W',
        customer: 'Maya R.', itemCount: 2, assignedAt: '2026-12-16T18:00:00Z', deliveredAt: null,
      },
      {
        id: 'd-2', number: 'QD-1041', status: 'picked_up', address: '88 Harbour St',
        customer: 'Customer', itemCount: 3, assignedAt: '2026-12-16T17:00:00Z', deliveredAt: null,
      },
    ]);
  });

  it('throws when either request fails', async () => {
    mockOrder.mockResolvedValueOnce({ data: null, error: { message: 'JWT expired' } });
    await expect(getMyDeliveries()).rejects.toThrow('JWT expired');
    mockOrder.mockResolvedValue(ok(rows));
    mockRpc.mockResolvedValueOnce({ data: null, error: { message: 'not allowed' } });
    await expect(getMyDeliveries()).rejects.toThrow('not allowed');
  });
});

describe('getDelivery', () => {
  const row = (status: string) => ({
    id: 'd-1', status, assigned_at: '2026-12-16T18:00:00Z', picked_up_at: null, delivered_at: null,
    orders: { number: 1045, delivery_address: '220 King St W', order_items: [{ name: 'Cold Brew', quantity: 1 }, { name: 'Yogurt', quantity: 2 }] },
  });

  it('reads one delivery with items and the drop-off position', async () => {
    mockMaybeSingle.mockResolvedValue(ok(row('assigned')));
    mockRpc.mockResolvedValue(ok([{ delivery_id: 'd-1', display_name: 'Maya R.', lat: 43.65, lng: -79.38 }]));
    const delivery = await getDelivery('d-1');
    expect(mockEq).toHaveBeenCalledWith('id', 'd-1');
    expect(mockRpc).toHaveBeenCalledWith('driver_delivery_drops', { p_delivery: 'd-1' });
    expect(delivery).toMatchObject({
      id: 'd-1', number: 'QD-1045', status: 'assigned', address: '220 King St W',
      customer: 'Maya R.', itemCount: 3, dropoff: { lat: 43.65, lng: -79.38 },
      items: [{ name: 'Cold Brew', quantity: 1 }, { name: 'Yogurt', quantity: 2 }],
    });
  });

  it('has no position once the server withholds it (delivered)', async () => {
    mockMaybeSingle.mockResolvedValue(ok(row('delivered')));
    mockRpc.mockResolvedValue(ok([{ delivery_id: 'd-1', display_name: 'Maya R.', lat: null, lng: null }]));
    expect((await getDelivery('d-1'))?.dropoff).toBeNull();
  });

  it('still loads a cancelled delivery, with no name or position', async () => {
    mockMaybeSingle.mockResolvedValue(ok(row('cancelled')));
    mockRpc.mockResolvedValue(ok([]));
    const delivery = await getDelivery('d-1');
    expect(delivery?.status).toBe('cancelled');
    expect(delivery?.customer).toBeNull();
    expect(delivery?.dropoff).toBeNull();
  });

  it('is null when the delivery cannot be read', async () => {
    mockMaybeSingle.mockResolvedValue(ok(null));
    mockRpc.mockResolvedValue(ok([]));
    expect(await getDelivery('d-1')).toBeNull();
  });

  it('throws on a server error', async () => {
    mockMaybeSingle.mockResolvedValue({ data: null, error: { message: 'boom' } });
    mockRpc.mockResolvedValue(ok([]));
    await expect(getDelivery('d-1')).rejects.toThrow('boom');
  });
});

describe('advance', () => {
  it('calls advance_delivery with the delivery and the target status only', async () => {
    mockRpc.mockResolvedValue({ data: {}, error: null });
    await advance('d-1', 'picked_up');
    expect(mockRpc).toHaveBeenCalledWith('advance_delivery', { p_delivery: 'd-1', p_to: 'picked_up' });
  });

  it('throws an ApiError carrying the Postgres code', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { code: '22023', message: 'invalid transition' } });
    const failure = await advance('d-1', 'delivered').catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(ApiError);
    expect((failure as ApiError).code).toBe('22023');
  });

  it("uses the code 'network' when the request never reached the server", async () => {
    mockRpc.mockResolvedValue({ data: null, error: { code: '', message: 'Failed to fetch' } });
    const failure = (await advance('d-1', 'delivered').catch((e: unknown) => e)) as ApiError;
    expect(failure.code).toBe('network');
  });
});
