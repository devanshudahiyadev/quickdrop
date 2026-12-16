import { Text } from 'react-native';
import { act, create } from 'react-test-renderer';
import { DeliveryDetailView } from '@/features/driver/DeliveryDetail/DeliveryDetailView';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('react-native-maps', () => {
  const { View } = jest.requireActual('react-native');
  return { __esModule: true, default: View, Marker: View };
});

const BASE: Parameters<typeof DeliveryDetailView>[0] = {
  status: 'ready',
  badgeStatus: 'assigned',
  address: '220 King St W, Unit 4',
  sub: 'Maya R. · 2 items',
  items: [
    { name: 'Cold Brew Coffee', quantity: 1 },
    { name: 'Greek Yogurt', quantity: 2 },
  ],
  dropoff: { lat: 43.65, lng: -79.38 },
  alert: null,
  action: { label: 'Mark Picked Up', icon: 'box' },
  advancing: false,
  onAdvance: jest.fn(),
  onRetry: jest.fn(),
};

const texts = (r: ReturnType<typeof create>) =>
  r.root.findAllByType(Text).map(n => [n.props.children].flat().join('')).join('|');
const buttonsOf = (r: ReturnType<typeof create>) =>
  r.root
    .findAllByProps({ accessibilityRole: 'button' })
    .filter(node => node.parent?.props.accessibilityRole !== 'button');

async function render(props: Partial<typeof BASE> = {}) {
  let renderer!: ReturnType<typeof create>;
  await act(async () => {
    renderer = create(<DeliveryDetailView {...BASE} {...props} />);
  });
  return renderer;
}

describe('DeliveryDetailView', () => {
  it('shows the drop-off address, customer line, status and items', async () => {
    const renderer = await render();
    const all = texts(renderer);
    expect(all).toContain('DROP-OFF');
    expect(all).toContain('220 King St W, Unit 4');
    expect(all).toContain('Maya R. · 2 items');
    expect(all).toContain('Driver assigned');
    expect(all).toContain('Cold Brew Coffee');
    expect(all).toContain('× 2');
    await act(async () => renderer.unmount());
  });

  it('draws the map with the drop-off, labelled for screen readers', async () => {
    const renderer = await render();
    expect(
      renderer.root.findAll(n => n.props.accessibilityLabel === 'Map showing the drop-off at 220 King St W, Unit 4').length,
    ).toBeGreaterThan(0);
    await act(async () => renderer.unmount());
  });

  it('draws no map without a position', async () => {
    const renderer = await render({ dropoff: null });
    expect(renderer.root.findAll(n => String(n.props.accessibilityLabel).startsWith('Map showing'))).toHaveLength(0);
    await act(async () => renderer.unmount());
  });

  it('runs the action from the bottom button', async () => {
    const onAdvance = jest.fn();
    const renderer = await render({ onAdvance });
    expect(texts(renderer)).toContain('Mark Picked Up');
    await act(async () => buttonsOf(renderer)[0].props.onPress());
    expect(onAdvance).toHaveBeenCalledTimes(1);
    await act(async () => renderer.unmount());
  });

  it('blocks the button while the request runs', async () => {
    const renderer = await render({ advancing: true });
    expect(buttonsOf(renderer)[0].props.accessibilityState).toEqual({ disabled: true, busy: true });
    await act(async () => renderer.unmount());
  });

  it('has no action bar when there is no action (delivered or cancelled)', async () => {
    const renderer = await render({ action: null, badgeStatus: 'delivered' });
    expect(buttonsOf(renderer)).toHaveLength(0);
    await act(async () => renderer.unmount());
  });

  it('shows the cancelled warning and no action bar', async () => {
    const renderer = await render({
      badgeStatus: 'cancelled',
      action: null,
      dropoff: null,
      alert: { tone: 'warning', title: 'Order cancelled', message: 'This order was cancelled by the customer.' },
    });
    const all = texts(renderer);
    expect(all).toContain('This order was cancelled by the customer.');
    expect(all).toContain('Cancelled');
    expect(buttonsOf(renderer)).toHaveLength(0);
    await act(async () => renderer.unmount());
  });

  it('shows a failed update as an error alert', async () => {
    const renderer = await render({
      alert: { tone: 'danger', title: "Couldn't update", message: 'This delivery was already updated. We refreshed it.' },
    });
    expect(texts(renderer)).toContain('This delivery was already updated. We refreshed it.');
    await act(async () => renderer.unmount());
  });

  it('shows an error with Try Again, a not-found message and a loading state', async () => {
    const onRetry = jest.fn();
    const error = await render({ status: 'error', badgeStatus: undefined, onRetry });
    expect(texts(error)).toContain("We couldn't load this delivery");
    await act(async () => buttonsOf(error)[0].props.onPress());
    expect(onRetry).toHaveBeenCalledTimes(1);
    await act(async () => error.unmount());

    const missing = await render({ status: 'notFound', badgeStatus: undefined });
    expect(texts(missing)).toContain("We couldn't find this delivery.");
    await act(async () => missing.unmount());

    const loading = await render({ status: 'loading', badgeStatus: undefined });
    expect(texts(loading)).not.toContain('DROP-OFF');
    await act(async () => loading.unmount());
  });
});
