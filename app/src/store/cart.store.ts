// Cart: product ids and quantities only. No prices here: the server prices every order from the products table.
import { create } from 'zustand';
import { MAX_QTY } from '@/utils/constant';

export interface CartState {
  items: Record<string, number>;
  // Whole numbers from 0 to MAX_QTY; 0 removes the product
  setQty: (productId: string, qty: number) => void;
  clear: () => void;
}

export const useCartStore = create<CartState>()(set => ({
  items: {},
  setQty: (productId, qty) =>
    set(state => {
      if (!Number.isFinite(qty)) {
        return state;
      }
      const next = Math.max(0, Math.min(MAX_QTY, Math.round(qty)));
      if ((state.items[productId] ?? 0) === next) {
        return state;
      }
      const items = { ...state.items };
      if (next === 0) {
        delete items[productId];
      } else {
        items[productId] = next;
      }
      return { items };
    }),
  clear: () => set({ items: {} }),
}));

// Total quantity across products
export const selectCartCount = (state: CartState): number =>
  Object.values(state.items).reduce((sum, qty) => sum + qty, 0);

export const selectQty =
  (productId: string) =>
  (state: CartState): number =>
    state.items[productId] ?? 0;
