import { getOrderStatus } from '@/api/orders.api';

const mockMaybeSingle = jest.fn();
const mockEq = jest.fn((..._a: unknown[]) => ({ maybeSingle: mockMaybeSingle }));
const mockSelect = jest.fn((..._a: unknown[]) => ({ eq: mockEq }));
const mockFrom = jest.fn((..._a: unknown[]) => ({ select: mockSelect }));
jest.mock('@/lib/supabase', () => ({ supabase: { from: (...a: unknown[]) => mockFrom(...a) } }));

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
