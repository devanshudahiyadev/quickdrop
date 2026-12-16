import { Text } from 'react-native';
import { act, create } from 'react-test-renderer';
import { OrdersView } from '@/features/orders/Orders/OrdersView';
import type { OrderSummary } from '@/types/models';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const ROWS: OrderSummary[] = [
  { id: 'o-1', number: 'QD-1044', status: 'picked_up', totalCents: 2485, itemCount: 3, placedAt: 'Today 6:12 pm' },
  { id: 'o-2', number: 'QD-1039', status: 'confirmed', totalCents: 1648, itemCount: 2, placedAt: 'Yesterday' },
];

// findAllByProps also returns the wrapper nodes a Pressable renders; keep the outermost of each
const radiosOf = (r: ReturnType<typeof create>) =>
  r.root
    .findAllByProps({ accessibilityRole: 'radio' })
    .filter(node => node.parent?.props.accessibilityRole !== 'radio');

const texts = (r: ReturnType<typeof create>) =>
  r.root.findAllByType(Text).map(n => [n.props.children].flat().join('')).join('|');

async function render(props: Partial<Parameters<typeof OrdersView>[0]> = {}) {
  const onChangeSegment = jest.fn();
  const onOpenOrder = jest.fn();
  const onRetry = jest.fn();
  let renderer!: ReturnType<typeof create>;
  await act(async () => {
    renderer = create(
      <OrdersView
        status="ready"
        segment="current"
        rows={ROWS}
        counts={{ current: 2, past: 5 }}
        onChangeSegment={onChangeSegment}
        onOpenOrder={onOpenOrder}
        onRetry={onRetry}
        {...props}
      />,
    );
  });
  return { renderer, onChangeSegment, onOpenOrder, onRetry };
}

describe('OrdersView', () => {
  it('shows the title, both tabs with counts and each order with its status word', async () => {
    const { renderer } = await render();
    const all = texts(renderer);
    expect(all).toContain('Orders');
    expect(all).toContain('Current');
    expect(all).toContain('Past');
    expect(all).toContain('Order QD-1044');
    expect(all).toContain('On the way');
    expect(all).toContain('Confirmed');
    await act(async () => renderer.unmount());
  });

  it('marks the selected tab and switches on tap', async () => {
    const { renderer, onChangeSegment } = await render();
    const radios = radiosOf(renderer);
    expect(radios.map(r => r.props.accessibilityState.checked)).toEqual([true, false]);
    await act(async () => radios[1].props.onPress());
    expect(onChangeSegment).toHaveBeenCalledWith('past');
    await act(async () => renderer.unmount());
  });

  it('opens the tapped order', async () => {
    const { renderer, onOpenOrder } = await render();
    const row = renderer.root.findAllByProps({ accessibilityHint: 'Opens order details' })[0];
    await act(async () => row.props.onPress());
    expect(onOpenOrder).toHaveBeenCalledWith(ROWS[0]);
    await act(async () => renderer.unmount());
  });

  it('shows an empty message for the tab with no orders', async () => {
    const { renderer } = await render({ rows: [], segment: 'past' });
    expect(texts(renderer)).toContain('No past orders');
    await act(async () => renderer.unmount());
  });

  it('shows an error with Try Again', async () => {
    const { renderer, onRetry } = await render({ status: 'error', rows: [] });
    expect(texts(renderer)).toContain("We couldn't load your orders");
    const retry = renderer.root.findByProps({ accessibilityRole: 'button' });
    await act(async () => retry.props.onPress());
    expect(onRetry).toHaveBeenCalledTimes(1);
    await act(async () => renderer.unmount());
  });

  it('shows no tabs while loading', async () => {
    const { renderer } = await render({ status: 'loading', rows: [] });
    expect(radiosOf(renderer)).toHaveLength(0);
    await act(async () => renderer.unmount());
  });
});
