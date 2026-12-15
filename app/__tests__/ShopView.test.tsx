import { act, create } from 'react-test-renderer';
import type { ReactTestInstance } from 'react-test-renderer';
import { StyleSheet, Text } from 'react-native';
import { ShopView } from '@/features/shop/Shop/ShopView';
import type { ShopRow } from '@/features/shop/Shop/hooks/useShop';

jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);

const ROWS: ShopRow[] = [
  { product: { id: 'p-1', name: 'Bananas', unit: '6 pack', priceCents: 240, icon: 'bag' }, qty: 0 },
  { product: { id: 'p-2', name: 'Oat Milk', unit: '1 L', priceCents: 499, icon: 'box' }, qty: 2 },
];

const base = {
  status: 'ready' as const,
  rows: ROWS,
  itemCount: 0,
  subtotalCents: 0,
  subtitle: 'Delivering to 88 Queen St W, Toronto',
  onChangeQty: jest.fn(),
  onRetry: jest.fn(),
  onCheckout: jest.fn(),
};

const mounted: ReturnType<typeof create>[] = [];

// Unmount everything: the loading skeleton runs an endless animation that would keep Jest alive
afterEach(async () => {
  await act(async () => {
    mounted.splice(0).forEach(renderer => renderer.unmount());
  });
});

async function render(props: Partial<React.ComponentProps<typeof ShopView>> = {}) {
  let renderer!: ReturnType<typeof create>;
  await act(async () => {
    renderer = create(<ShopView {...base} {...props} />);
  });
  mounted.push(renderer);
  const texts = () =>
    renderer.root
      .findAllByType(Text)
      .map((n: ReactTestInstance) => [n.props.children].flat(Infinity).join(''))
      .join('|');
  const press = (label: string) => {
    const node = renderer.root.findAll(
      n => n.props.accessibilityRole === 'button' && n.props.accessibilityLabel === label,
    )[0];
    return act(async () => node.props.onPress());
  };
  return { renderer, texts, press };
}

beforeEach(() => jest.clearAllMocks());

describe('ShopView: content', () => {
  it('shows the title, the address subtitle and the number of products', async () => {
    const { texts } = await render();
    expect(texts()).toContain('Shop');
    expect(texts()).toContain('Delivering to 88 Queen St W, Toronto');
    expect(texts()).toContain('2 items');
  });

  it('does not promise a delivery time', async () => {
    const { texts } = await render();
    expect(texts()).not.toMatch(/min|delivered in/i);
  });

  it('omits the subtitle when there is none', async () => {
    const { texts } = await render({ subtitle: undefined });
    expect(texts()).not.toContain('Delivering to');
  });

  it('lists each product with its unit and price', async () => {
    const { texts } = await render();
    expect(texts()).toContain('Bananas');
    expect(texts()).toContain('6 pack · ');
    expect(texts()).toContain('$2.40');
    expect(texts()).toContain('Oat Milk');
    expect(texts()).toContain('1 L · ');
    expect(texts()).toContain('$4.99');
  });

  it('reports a change of quantity with the product id', async () => {
    const onChangeQty = jest.fn();
    const { press } = await render({ onChangeQty });
    await press('Add one Bananas');
    expect(onChangeQty).toHaveBeenCalledWith('p-1', 1);
    await press('Add one Oat Milk');
    expect(onChangeQty).toHaveBeenLastCalledWith('p-2', 3);
    await press('Remove one Oat Milk');
    expect(onChangeQty).toHaveBeenLastCalledWith('p-2', 1);
  });
});

describe('ShopView: states', () => {
  it('shows a loading skeleton and no product rows while loading', async () => {
    const { renderer, texts } = await render({ status: 'loading', rows: [] });
    expect(renderer.root.findAllByProps({ accessibilityLabel: 'Loading' }).length).toBeGreaterThan(0);
    expect(texts()).not.toContain('Bananas');
  });

  it('shows an error with Try Again that calls onRetry', async () => {
    const onRetry = jest.fn();
    const { texts, renderer } = await render({ status: 'error', rows: [], onRetry });
    expect(texts()).toContain("We couldn't load the products");
    const retry = renderer.root.findAll(
      n => n.props.accessibilityRole === 'button' && n.findAllByType(Text).some(t => [t.props.children].flat().join('') === 'Try Again'),
    )[0];
    await act(async () => retry.props.onPress());
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('shows an empty state when there are no products', async () => {
    const { texts } = await render({ status: 'empty', rows: [] });
    expect(texts()).toContain('No products yet');
  });

  it('keeps the title visible in every state', async () => {
    for (const status of ['loading', 'error', 'empty'] as const) {
      expect((await render({ status, rows: [] })).texts()).toContain('Shop');
    }
  });
});

describe('ShopView: cart bar', () => {
  it('is hidden while the cart is empty', async () => {
    const { texts } = await render({ itemCount: 0 });
    expect(texts()).not.toContain('Checkout');
    expect(texts()).not.toContain('+ delivery');
  });

  it('shows the count, the display subtotal and a Checkout button when there are items', async () => {
    const { texts } = await render({ itemCount: 3, subtotalCents: 1238 });
    expect(texts()).toContain('3 items');
    expect(texts()).toContain('$12.38');
    expect(texts()).toContain('+ delivery');
    expect(texts()).toContain('Checkout');
  });

  it('uses the singular for one item', async () => {
    expect((await render({ itemCount: 1, subtotalCents: 240 })).texts()).toContain('1 item');
  });

  it('opens checkout when Checkout is pressed', async () => {
    const onCheckout = jest.fn();
    const { renderer } = await render({ itemCount: 2, subtotalCents: 998, onCheckout });
    const checkout = renderer.root.findAll(
      n => n.props.accessibilityRole === 'button' && n.findAllByType(Text).some(t => [t.props.children].flat().join('') === 'Checkout'),
    )[0];
    await act(async () => checkout.props.onPress());
    expect(onCheckout).toHaveBeenCalledTimes(1);
  });

  it('floats just above the bottom of the screen, which already ends at the tab bar', async () => {
    const { renderer } = await render({ itemCount: 1, subtotalCents: 240 });
    const floating = renderer.root.findAll(
      n => StyleSheet.flatten(n.props.style)?.position === 'absolute',
    )[0];
    expect(StyleSheet.flatten(floating.props.style).bottom).toBe(8);
  });
});
