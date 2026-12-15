import { getProducts } from '@/api/products.api';

const mockOrder = jest.fn();
const mockEq = jest.fn((..._args: unknown[]) => ({ order: mockOrder }));
const mockSelect = jest.fn((..._args: unknown[]) => ({ eq: mockEq }));
const mockFrom = jest.fn((..._args: unknown[]) => ({ select: mockSelect }));

jest.mock('@/lib/supabase', () => ({
  supabase: { from: (...args: unknown[]) => mockFrom(...args) },
}));

const ROWS = [
  { id: 'p-1', name: 'Bananas', unit: '6 pack', price_cents: 240 },
  { id: 'p-2', name: 'Oat Milk', unit: '1 L', price_cents: 499 },
];

beforeEach(() => jest.clearAllMocks());

describe('getProducts', () => {
  it('asks for active products only, ordered by name', async () => {
    mockOrder.mockResolvedValue({ data: ROWS, error: null });
    await getProducts();
    expect(mockFrom).toHaveBeenCalledWith('products');
    expect(mockSelect).toHaveBeenCalledWith('id,name,unit,price_cents');
    expect(mockEq).toHaveBeenCalledWith('active', true);
    expect(mockOrder).toHaveBeenCalledWith('name');
  });

  it('maps price_cents to priceCents and keeps the order it was given', async () => {
    mockOrder.mockResolvedValue({ data: ROWS, error: null });
    expect(await getProducts()).toEqual([
      { id: 'p-1', name: 'Bananas', unit: '6 pack', priceCents: 240 },
      { id: 'p-2', name: 'Oat Milk', unit: '1 L', priceCents: 499 },
    ]);
  });

  it('returns an empty list when there are no products or no data', async () => {
    mockOrder.mockResolvedValue({ data: [], error: null });
    expect(await getProducts()).toEqual([]);
    mockOrder.mockResolvedValue({ data: null, error: null });
    expect(await getProducts()).toEqual([]);
  });

  it('throws the server message on an error so the query can show an error state', async () => {
    mockOrder.mockResolvedValue({ data: null, error: { message: 'JWT expired' } });
    await expect(getProducts()).rejects.toThrow('JWT expired');
  });
});
