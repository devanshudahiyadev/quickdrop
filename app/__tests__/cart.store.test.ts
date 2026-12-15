import { MAX_QTY } from '@/utils/constant';
import { selectCartCount, selectQty, useCartStore } from '@/store/cart.store';

const state = () => useCartStore.getState();

beforeEach(() => state().clear());

describe('cart store: setQty', () => {
  it('starts empty', () => {
    expect(state().items).toEqual({});
    expect(selectCartCount(state())).toBe(0);
  });

  it('adds a product and changes its quantity', () => {
    state().setQty('oat', 1);
    expect(state().items).toEqual({ oat: 1 });
    state().setQty('oat', 4);
    expect(state().items).toEqual({ oat: 4 });
  });

  it('removes the product when the quantity goes to 0', () => {
    state().setQty('oat', 2);
    state().setQty('oat', 0);
    expect(state().items).toEqual({});
    expect('oat' in state().items).toBe(false);
  });

  it('keeps products independent of each other', () => {
    state().setQty('oat', 2);
    state().setQty('eggs', 1);
    state().setQty('oat', 0);
    expect(state().items).toEqual({ eggs: 1 });
  });

  it('caps the quantity at the per-product maximum (10)', () => {
    expect(MAX_QTY).toBe(10);
    state().setQty('oat', 11);
    expect(state().items.oat).toBe(10);
    state().setQty('oat', 9999);
    expect(state().items.oat).toBe(10);
  });

  it('never goes below zero, and a negative quantity just removes the product', () => {
    state().setQty('oat', 3);
    state().setQty('oat', -5);
    expect(state().items).toEqual({});
    state().setQty('eggs', -1);
    expect(state().items).toEqual({});
  });

  it('rounds fractions to whole numbers', () => {
    state().setQty('oat', 2.4);
    expect(state().items.oat).toBe(2);
    state().setQty('oat', 2.6);
    expect(state().items.oat).toBe(3);
    state().setQty('eggs', 0.4);
    expect('eggs' in state().items).toBe(false);
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    'ignores %s and leaves the cart untouched',
    bad => {
      state().setQty('oat', 2);
      state().setQty('oat', bad);
      state().setQty('eggs', bad);
      expect(state().items).toEqual({ oat: 2 });
    },
  );

  it('does not create a new state object when nothing changes (no pointless re-render)', () => {
    state().setQty('oat', 2);
    const before = state().items;
    state().setQty('oat', 2);
    state().setQty('eggs', 0);
    expect(state().items).toBe(before);
  });

  it('never mutates the previous items object', () => {
    state().setQty('oat', 1);
    const before = state().items;
    state().setQty('oat', 2);
    expect(before).toEqual({ oat: 1 });
  });
});

describe('cart store: clear and selectors', () => {
  it('clear empties the cart', () => {
    state().setQty('oat', 2);
    state().setQty('eggs', 3);
    state().clear();
    expect(state().items).toEqual({});
    expect(selectCartCount(state())).toBe(0);
  });

  it('count is the sum of all quantities', () => {
    state().setQty('oat', 2);
    expect(selectCartCount(state())).toBe(2);
    state().setQty('eggs', 3);
    state().setQty('yogurt', 10);
    expect(selectCartCount(state())).toBe(15);
    state().setQty('oat', 0);
    expect(selectCartCount(state())).toBe(13);
  });

  it('selectQty reads one product and is 0 for an unknown one', () => {
    state().setQty('oat', 4);
    expect(selectQty('oat')(state())).toBe(4);
    expect(selectQty('unknown')(state())).toBe(0);
  });

  it('holds only product ids and whole-number quantities: no prices', () => {
    state().setQty('oat', 2);
    state().setQty('eggs', 1);
    const snapshot = JSON.stringify(state().items);
    expect(snapshot).not.toMatch(/price|cents|total|amount/i);
    for (const qty of Object.values(state().items)) {
      expect(Number.isInteger(qty)).toBe(true);
    }
    expect(Object.keys(state()).sort()).toEqual(['clear', 'items', 'setQty']);
  });
});
