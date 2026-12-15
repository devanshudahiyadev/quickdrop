import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement, ReactNode } from 'react';
import { act } from 'react-test-renderer';
import { useShop } from '@/features/shop/Shop/hooks/useShop';
import { useCartStore } from '@/store/cart.store';
import type { Product } from '@/types/models';
import { renderHook } from './support/renderHook';

const mockGetProducts = jest.fn();
let mockProfile: { address: string } | null = { address: '88 Queen St W, Toronto' };

jest.mock('@/api/products.api', () => ({
  getProducts: () => mockGetProducts(),
}));
jest.mock('@/hooks/useSession', () => ({
  useSession: () => ({ profile: mockProfile }),
}));

const PRODUCTS: Product[] = [
  { id: 'p-1', name: 'Bananas', unit: '6 pack', priceCents: 240 },
  { id: 'p-2', name: 'Cold Brew Coffee', unit: '4 x 300 ml', priceCents: 1199 },
  { id: 'p-3', name: 'Oat Milk', unit: '1 L', priceCents: 499 },
];

const clients: QueryClient[] = [];
const unmounts: (() => Promise<void>)[] = [];

function setup() {
  // gcTime Infinity: no cache-expiry timers left running after a test
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  clients.push(client);
  const wrapper = ({ children }: { children: ReactNode }): ReactElement => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return {
    client,
    render: async () => {
      const hook = await renderHook(() => useShop(), wrapper);
      unmounts.push(hook.unmount);
      return hook;
    },
  };
}
// React Query hands results to React on a timer, so wait one real tick
const flush = () =>
  act(async () => {
    await new Promise<void>(resolve => setTimeout(resolve, 5));
  });

// Unmount first: a mounted hook would react to the cache being cleared and refetch
afterEach(async () => {
  await Promise.all(unmounts.splice(0).map(unmount => unmount()));
  clients.splice(0).forEach(client => client.clear());
});

beforeEach(() => {
  jest.clearAllMocks();
  useCartStore.getState().clear();
  mockProfile = { address: '88 Queen St W, Toronto' };
  mockGetProducts.mockResolvedValue(PRODUCTS);
});

describe('useShop: states', () => {
  it('is loading until the products arrive', async () => {
    let release!: (value: Product[]) => void;
    mockGetProducts.mockImplementation(() => new Promise<Product[]>(r => (release = r)));
    const { result } = await setup().render();
    expect(result.current.status).toBe('loading');
    expect(result.current.rows).toEqual([]);
    await act(async () => release(PRODUCTS));
    await flush();
    expect(result.current.status).toBe('ready');
  });

  it('is ready with one row per product, in the order the server returned them', async () => {
    const { result } = await setup().render();
    await flush();
    expect(result.current.status).toBe('ready');
    expect(result.current.rows.map(r => r.product.name)).toEqual([
      'Bananas',
      'Cold Brew Coffee',
      'Oat Milk',
    ]);
  });

  it('is empty when there are no products', async () => {
    mockGetProducts.mockResolvedValue([]);
    const { result } = await setup().render();
    await flush();
    expect(result.current.status).toBe('empty');
  });

  it('is error when the products cannot be loaded, and retry loads them', async () => {
    mockGetProducts.mockRejectedValueOnce(new Error('offline'));
    const { result } = await setup().render();
    await flush();
    expect(result.current.status).toBe('error');
    await act(async () => {
      await result.current.retry();
    });
    await flush();
    expect(result.current.status).toBe('ready');
    expect(mockGetProducts).toHaveBeenCalledTimes(2);
  });

  it('keeps showing products already loaded when a later refresh fails', async () => {
    const { result } = await setup().render();
    await flush();
    mockGetProducts.mockRejectedValue(new Error('offline'));
    await act(async () => {
      await result.current.retry();
    });
    await flush();
    expect(result.current.status).toBe('ready');
    expect(result.current.rows).toHaveLength(3);
  });

  it('alternates the thumbnail icon by position, like the design', async () => {
    const { result } = await setup().render();
    await flush();
    expect(result.current.rows.map(r => r.product.icon)).toEqual(['bag', 'box', 'bag']);
  });
});

describe('useShop: cart', () => {
  it('starts with zero quantities, zero count and a zero subtotal', async () => {
    const { result } = await setup().render();
    await flush();
    expect(result.current.rows.every(r => r.qty === 0)).toBe(true);
    expect(result.current.itemCount).toBe(0);
    expect(result.current.subtotalCents).toBe(0);
  });

  it('reflects quantities set through setQty, with count and a subtotal from the loaded prices', async () => {
    const { result } = await setup().render();
    await flush();
    await act(async () => {
      result.current.setQty('p-1', 2);
      result.current.setQty('p-3', 1);
    });
    expect(result.current.rows.map(r => r.qty)).toEqual([2, 0, 1]);
    expect(result.current.itemCount).toBe(3);
    expect(result.current.subtotalCents).toBe(2 * 240 + 1 * 499);
  });

  it('removing a product (qty 0) updates the subtotal and count', async () => {
    const { result } = await setup().render();
    await flush();
    await act(async () => result.current.setQty('p-2', 3));
    expect(result.current.subtotalCents).toBe(3 * 1199);
    await act(async () => result.current.setQty('p-2', 0));
    expect(result.current.subtotalCents).toBe(0);
    expect(result.current.itemCount).toBe(0);
  });

  it('caps a quantity at 10 through the store', async () => {
    const { result } = await setup().render();
    await flush();
    await act(async () => result.current.setQty('p-1', 50));
    expect(result.current.rows[0].qty).toBe(10);
    expect(result.current.subtotalCents).toBe(10 * 240);
  });

  it('only prices products that are loaded: a stale id in the cart does not break the subtotal', async () => {
    useCartStore.getState().setQty('retired-product', 2);
    const { result } = await setup().render();
    await flush();
    expect(result.current.subtotalCents).toBe(0);
    expect(result.current.rows).toHaveLength(3);
    expect(Number.isFinite(result.current.subtotalCents)).toBe(true);
  });

  it('the store itself never receives a price', async () => {
    const { result } = await setup().render();
    await flush();
    await act(async () => result.current.setQty('p-1', 2));
    expect(JSON.stringify(useCartStore.getState().items)).toBe('{"p-1":2}');
  });
});

describe('useShop: subtitle', () => {
  it('says where the order is going, from the profile address', async () => {
    const { result } = await setup().render();
    expect(result.current.subtitle).toBe('Delivering to 88 Queen St W, Toronto');
  });

  it.each([[null], [{ address: '' }]])('has no subtitle without an address (%j)', async profile => {
    mockProfile = profile;
    const { result } = await setup().render();
    expect(result.current.subtitle).toBeUndefined();
  });
});
