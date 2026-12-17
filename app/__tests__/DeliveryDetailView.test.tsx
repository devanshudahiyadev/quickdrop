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
  location: null,
  locationBlocked: false,
  canNavigate: false,
  onNavigate: jest.fn(),
  onLocationAction: jest.fn(),
  explainerOpen: false,
  onExplainerAnswer: jest.fn(),
  battery: null,
  onBatteryNotNow: jest.fn(),
  onBatteryStartAnyway: jest.fn(),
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

describe('DeliveryDetailView: location sharing', () => {
  const labelOf = (node: { findAllByType: (t: typeof Text) => { props: { children?: unknown } }[] }) =>
    node.findAllByType(Text).map(n => [n.props.children].flat().join('')).join('');

  it('says the location is being shared while it is', async () => {
    const renderer = await render({ badgeStatus: 'picked_up', location: 'sharing' });
    expect(texts(renderer)).toContain('Sharing live location with the customer.');
    await act(async () => renderer.unmount());
  });

  it('warns when picked up and not sharing, with a Share Location action', async () => {
    const onLocationAction = jest.fn();
    const renderer = await render({ badgeStatus: 'picked_up', location: 'off', onLocationAction });
    expect(texts(renderer)).toContain('Live location is off');
    const share = buttonsOf(renderer).find(b => labelOf(b) === 'Share Location');
    expect(share).toBeDefined();
    await act(async () => share?.props.onPress());
    expect(onLocationAction).toHaveBeenCalledTimes(1);
    await act(async () => renderer.unmount());
  });

  it('points to Settings when location access is blocked', async () => {
    const renderer = await render({ badgeStatus: 'picked_up', location: 'off', locationBlocked: true });
    expect(texts(renderer)).toContain('Location access is blocked');
    expect(buttonsOf(renderer).some(b => labelOf(b) === 'Open Settings')).toBe(true);
    expect(buttonsOf(renderer).some(b => labelOf(b) === 'Share Location')).toBe(false);
    await act(async () => renderer.unmount());
  });

  it('shows neither message when there is nothing to say', async () => {
    const renderer = await render();
    expect(texts(renderer)).not.toContain('Sharing live location');
    expect(texts(renderer)).not.toContain('Live location is off');
    await act(async () => renderer.unmount());
  });

  it('shows the explainer sheet when asked and passes the answer on', async () => {
    const onExplainerAnswer = jest.fn();
    const renderer = await render({ explainerOpen: true, onExplainerAnswer });
    expect(texts(renderer)).toContain('Share your location with the customer');
    const go = buttonsOf(renderer).find(b => labelOf(b) === 'Continue');
    await act(async () => go?.props.onPress());
    expect(onExplainerAnswer).toHaveBeenCalledWith(true);
    await act(async () => renderer.unmount());
  });

  it('shows no battery banner unless the driver was asked', async () => {
    const renderer = await render();
    expect(texts(renderer)).not.toContain('Battery at');
    expect(texts(renderer)).not.toContain('Low Power Mode');
    await act(async () => renderer.unmount());
  });

  it('shows the low battery banner with Not Now and Start Anyway, and passes the taps on', async () => {
    const onBatteryNotNow = jest.fn();
    const onBatteryStartAnyway = jest.fn();
    const renderer = await render({
      battery: { level: 14, isLowPowerMode: false },
      onBatteryNotNow,
      onBatteryStartAnyway,
    });
    expect(texts(renderer)).toContain('Battery at 14%');
    await act(async () => buttonsOf(renderer).find(b => labelOf(b) === 'Not Now')?.props.onPress());
    expect(onBatteryNotNow).toHaveBeenCalledTimes(1);
    await act(async () => buttonsOf(renderer).find(b => labelOf(b) === 'Start Anyway')?.props.onPress());
    expect(onBatteryStartAnyway).toHaveBeenCalledTimes(1);
    await act(async () => renderer.unmount());
  });

  it('names Low Power Mode when the level is fine or unknown', async () => {
    const renderer = await render({ battery: { level: -1, isLowPowerMode: true } });
    expect(texts(renderer)).toContain('Low Power Mode is on');
    await act(async () => renderer.unmount());
  });

  it('shows Navigate under the map and passes the tap on', async () => {
    const onNavigate = jest.fn();
    const renderer = await render({ canNavigate: true, onNavigate });
    const button = buttonsOf(renderer).find(b => labelOf(b) === 'Navigate');
    expect(button).toBeDefined();
    await act(async () => button?.props.onPress());
    expect(onNavigate).toHaveBeenCalledTimes(1);
    await act(async () => renderer.unmount());
  });

  it('hides Navigate when there is nothing to navigate to', async () => {
    const renderer = await render({ canNavigate: false });
    expect(buttonsOf(renderer).some(b => labelOf(b) === 'Navigate')).toBe(false);
    await act(async () => renderer.unmount());
  });

  it('shows the driver\'s own dot without a locate button', async () => {
    const renderer = await render();
    const map = renderer.root.findAll(node => node.props.showsUserLocation !== undefined)[0];
    expect(map.props.showsUserLocation).toBe(true);
    expect(map.props.showsMyLocationButton).toBe(false);
    await act(async () => renderer.unmount());
  });
});
