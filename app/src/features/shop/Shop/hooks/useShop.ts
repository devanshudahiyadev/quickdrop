// Shop data: products from the server, the cart from the store, and a display-only subtotal
import { useQuery } from '@tanstack/react-query';
import { getProducts } from '@/api/products.api';
import { useSession } from '@/hooks/useSession';
import { selectCartCount, useCartStore } from '@/store/cart.store';
import type { Cents, Product } from '@/types/models';
import { PRODUCTS_STALE_MS, QUERY_KEYS } from '@/utils/constant';

export type ShopStatus = 'loading' | 'error' | 'empty' | 'ready';

export interface ShopRow {
  product: Product;
  qty: number;
}

export function useShop() {
  const { profile } = useSession();
  const query = useQuery({
    queryKey: QUERY_KEYS.products,
    queryFn: getProducts,
    staleTime: PRODUCTS_STALE_MS,
  });
  const items = useCartStore(state => state.items);
  const setQty = useCartStore(state => state.setQty);
  const itemCount = useCartStore(selectCartCount);

  const products = query.data ?? [];
  // The thumbnail icon alternates by position, like the design; the table has no icon column
  const rows: ShopRow[] = products.map((product, index) => ({
    product: { ...product, icon: index % 2 === 0 ? 'bag' : 'box' },
    qty: items[product.id] ?? 0,
  }));
  // Display only: the server recomputes every amount from the products table when it creates the payment
  const subtotalCents: Cents = rows.reduce(
    (sum, row) => sum + row.product.priceCents * row.qty,
    0,
  );

  // Data already on screen stays visible even if a later refetch fails
  const status: ShopStatus = query.data
    ? products.length === 0
      ? 'empty'
      : 'ready'
    : query.isPending
    ? 'loading'
    : 'error';

  return {
    status,
    rows,
    itemCount,
    subtotalCents,
    subtitle: profile?.address ? `Delivering to ${profile.address}` : undefined,
    setQty,
    retry: query.refetch,
  };
}
