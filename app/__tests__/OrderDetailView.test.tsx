import { Text } from 'react-native';
import { act, create } from 'react-test-renderer';
import { OrderDetailView } from '@/features/orders/OrderDetail/OrderDetailView';

const BASE: Parameters<typeof OrderDetailView>[0] = {
  status: 'ready',
  badgeStatus: 'assigned',
  headline: 'Driver assigned',
  subline: 'Your driver is heading to the store for your order.',
  alert: null,
  canTrack: false,
  canCancel: true,
  times: { confirmed: '6:12 pm', assigned: '6:13 pm' },
  items: [
    { id: 'p-1', label: '2 × Bananas', amountCents: 480 },
    { id: 'p-2', label: '1 × Oat Milk', amountCents: 499 },
  ],
  summaryLines: [
    { label: 'Items (3)', amountCents: 2000 },
    { label: 'Delivery', amountCents: 199 },
    { label: 'Tax (13% HST)', amountCents: 286 },
  ],
  totalCents: 2485,
  totalLabel: 'Paid',
  onTrack: jest.fn(),
  onRetry: jest.fn(),
};

const texts = (r: ReturnType<typeof create>) =>
  r.root.findAllByType(Text).map(n => [n.props.children].flat().join('')).join('|');

async function render(props: Partial<typeof BASE> = {}) {
  let renderer!: ReturnType<typeof create>;
  await act(async () => {
    renderer = create(<OrderDetailView {...BASE} {...props} />);
  });
  return renderer;
}

describe('OrderDetailView', () => {
  it('shows the headline, status, timeline times, items and the paid total', async () => {
    const renderer = await render();
    const all = texts(renderer);
    expect(all).toContain('Driver assigned');
    expect(all).toContain('6:12 pm');
    expect(all).toContain('2 × Bananas');
    expect(all).toContain('$4.80');
    expect(all).toContain('Paid');
    expect(all).toContain('$24.85');
    expect(all).toContain('You can cancel until the driver picks up your order');
    expect(all).not.toContain('Track Driver');
    await act(async () => renderer.unmount());
  });

  it('shows Track Driver once picked up, and no cancel hint', async () => {
    const onTrack = jest.fn();
    const renderer = await render({ canTrack: true, canCancel: false, badgeStatus: 'picked_up', onTrack });
    expect(texts(renderer)).toContain('Track Driver');
    expect(texts(renderer)).not.toContain('You can cancel');
    await act(async () => renderer.root.findByProps({ accessibilityRole: 'button' }).props.onPress());
    expect(onTrack).toHaveBeenCalledTimes(1);
    await act(async () => renderer.unmount());
  });

  it('shows the cancelled alert with the refund text', async () => {
    const renderer = await render({
      badgeStatus: 'cancelled',
      canCancel: false,
      alert: { tone: 'success', title: 'Order cancelled', message: '$24.85 is on its way back to your card.' },
    });
    const all = texts(renderer);
    expect(all).toContain('Order cancelled');
    expect(all).toContain('$24.85 is on its way back to your card.');
    await act(async () => renderer.unmount());
  });

  it('shows an error alert from a failed cancel', async () => {
    const renderer = await render({
      alert: { tone: 'danger', title: "Couldn't cancel", message: 'The driver already picked up your order.' },
    });
    expect(texts(renderer)).toContain('The driver already picked up your order.');
    await act(async () => renderer.unmount());
  });

  it('shows an error with Try Again, a not-found message and a loading state', async () => {
    const onRetry = jest.fn();
    const error = await render({ status: 'error', badgeStatus: null, onRetry });
    expect(texts(error)).toContain("We couldn't load this order");
    await act(async () => error.root.findByProps({ accessibilityRole: 'button' }).props.onPress());
    expect(onRetry).toHaveBeenCalledTimes(1);
    await act(async () => error.unmount());

    const missing = await render({ status: 'notFound', badgeStatus: null });
    expect(texts(missing)).toContain("We couldn't find this order.");
    await act(async () => missing.unmount());

    const loading = await render({ status: 'loading', badgeStatus: null });
    expect(texts(loading)).not.toContain('Paid');
    await act(async () => loading.unmount());
  });
});
