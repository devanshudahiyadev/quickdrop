import * as RN from 'react-native';
import { Text, View } from 'react-native';
import { Marker, Polyline } from 'react-native-maps';
import { act, create } from 'react-test-renderer';
import { TrackOrderView } from '@/features/orders/TrackOrder/TrackOrderView';
import { themes } from '@/theme/theme';

const mockFit = jest.fn();
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 10, bottom: 20, left: 0, right: 0 }),
}));
jest.mock('react-native-maps', () => {
  const React = require('react');
  const { View: V } = require('react-native');
  const MapView = React.forwardRef((props: Record<string, unknown>, ref: unknown) => {
    React.useImperativeHandle(ref, () => ({ fitToCoordinates: (...a: unknown[]) => mockFit(...a) }));
    return <V {...props} />;
  });
  // Separate components, so a test can tell a Marker from a Polyline
  const MockMarker = (props: Record<string, unknown>) => <V {...props} />;
  const MockPolyline = (props: Record<string, unknown>) => <V {...props} />;
  const MockMarkerAnimated = (props: Record<string, unknown>) => <V {...props} />;
  class AnimatedRegion {
    timing() {
      return { start: () => {} };
    }
  }
  return { __esModule: true, default: MapView, Marker: MockMarker, Polyline: MockPolyline, MarkerAnimated: MockMarkerAnimated, AnimatedRegion };
});

const DRIVER = { lat: 43.6426, lng: -79.3871 };
const DROPOFF = { lat: 43.6525, lng: -79.3832 };

const BASE: Parameters<typeof TrackOrderView>[0] = {
  status: 'ready',
  badgeStatus: 'picked_up',
  driver: DRIVER,
  dropoff: DROPOFF,
  stale: false,
  chip: 'Updated 4 s ago',
  etaLabel: 'Arriving in',
  eta: '9 min',
  driverTitle: 'Sam T. is your driver',
  driverInitials: 'ST',
  orderLine: 'Order QD-1044 · 4 items',
  times: { confirmed: '6:01 pm', assigned: '6:05 pm', picked_up: '6:20 pm' },
  onBack: jest.fn(),
  onRetry: jest.fn(),
};

const texts = (r: ReturnType<typeof create>) =>
  r.root.findAllByType(Text).map(n => [n.props.children].flat().join('')).join('|');
const buttonsOf = (r: ReturnType<typeof create>) =>
  r.root.findAllByProps({ accessibilityRole: 'button' }).filter(n => n.parent?.props.accessibilityRole !== 'button');
const map = (r: ReturnType<typeof create>) => r.root.findByProps({ toolbarEnabled: false });
const sheet = (r: ReturnType<typeof create>) => r.root.findAllByType(View).find(n => typeof n.props.onLayout === 'function' && n.props.pointerEvents === undefined);
const layoutSheet = (r: ReturnType<typeof create>, height: number) =>
  act(async () => sheet(r)?.props.onLayout({ nativeEvent: { layout: { height } } }));

async function render(props: Partial<typeof BASE> = {}) {
  let renderer!: ReturnType<typeof create>;
  await act(async () => {
    renderer = create(<TrackOrderView {...BASE} {...props} />);
  });
  return renderer;
}

// The scheme is set explicitly each time, so one test's dark mode can never leak into the next
let scheme: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  scheme = jest.spyOn(RN, 'useColorScheme').mockReturnValue('light');
});
afterEach(() => jest.restoreAllMocks());

describe('TrackOrderView: the screen', () => {
  it('shows the chip, the ETA, the driver and the order', async () => {
    const renderer = await render();
    const all = texts(renderer);
    expect(all).toContain('Updated 4 s ago');
    expect(all).toContain('Arriving in');
    expect(all).toContain('9 min');
    expect(all).toContain('Sam T. is your driver');
    expect(all).toContain('ST');
    expect(all).toContain('Order QD-1044 · 4 items');
    expect(all).toContain('On the way');
    expect(all).toContain('6:20 pm');
    await act(async () => renderer.unmount());
  });

  it('shows the stale wording passed to it', async () => {
    const renderer = await render({ stale: true, chip: 'Last seen 2 min ago', etaLabel: 'Estimated arrival (may be late)' });
    expect(texts(renderer)).toContain('Last seen 2 min ago');
    expect(texts(renderer)).toContain('Estimated arrival (may be late)');
    await act(async () => renderer.unmount());
  });

  it('goes back from the 44 pt back button', async () => {
    const onBack = jest.fn();
    const renderer = await render({ onBack });
    const back = buttonsOf(renderer).find(b => b.props.accessibilityLabel === 'Back to order');
    expect(back).toBeDefined();
    await act(async () => back?.props.onPress());
    expect(onBack).toHaveBeenCalledTimes(1);
    await act(async () => renderer.unmount());
  });

  it('shows an icon instead of initials when the driver has no name yet', async () => {
    const renderer = await render({ driverInitials: '', driverTitle: 'Your driver' });
    expect(texts(renderer)).toContain('Your driver');
    expect(texts(renderer)).not.toContain('ST');
    await act(async () => renderer.unmount());
  });
});

describe('TrackOrderView: the map', () => {
  it('follows the theme: light, then dark', async () => {
    const light = await render();
    expect(map(light).props.userInterfaceStyle).toBe('light');
    expect(JSON.stringify(map(light).props.customMapStyle)).toContain(themes.light.mapLand);
    await act(async () => light.unmount());
    scheme.mockReturnValue('dark');
    const dark = await render();
    expect(map(dark).props.userInterfaceStyle).toBe('dark');
    expect(JSON.stringify(map(dark).props.customMapStyle)).toContain(themes.dark.mapLand);
    await act(async () => dark.unmount());
  });

  it('draws the drop-off, the driver and a line between them', async () => {
    const renderer = await render();
    expect(renderer.root.findAllByType(Marker)).toHaveLength(1);
    expect(renderer.root.findAllByProps({ accessibilityLabel: 'Driver' }).length).toBeGreaterThan(0);
    // A casing under the coloured line
    expect(renderer.root.findAllByType(Polyline)).toHaveLength(2);
    await act(async () => renderer.unmount());
  });

  it('draws no line or driver while there is no driver position, and no drop-off marker without one', async () => {
    const waiting = await render({ driver: null });
    expect(waiting.root.findAllByType(Polyline)).toHaveLength(0);
    expect(waiting.root.findAllByProps({ accessibilityLabel: 'Driver' })).toHaveLength(0);
    expect(waiting.root.findAllByType(Marker)).toHaveLength(1);
    await act(async () => waiting.unmount());
    const noDropoff = await render({ dropoff: null });
    expect(noDropoff.root.findAllByType(Marker)).toHaveLength(0);
    expect(noDropoff.root.findAllByType(Polyline)).toHaveLength(0);
    await act(async () => noDropoff.unmount());
  });

  it('greys the line and the driver when the position is stale', async () => {
    const renderer = await render({ stale: true });
    const colours = renderer.root.findAllByType(Polyline).map(n => n.props.strokeColor);
    expect(colours).toContain(themes.light.inkSubtle);
    expect(colours).not.toContain(themes.light.primary);
    expect(renderer.root.findAllByProps({ accessibilityLabel: 'Driver, last known position' }).length).toBeGreaterThan(0);
    await act(async () => renderer.unmount());
  });
});

describe('TrackOrderView: the camera', () => {
  it('waits for the sheet to be measured, then fits both points with room for the sheet', async () => {
    const renderer = await render();
    expect(mockFit).not.toHaveBeenCalled();
    await layoutSheet(renderer, 300);
    expect(mockFit).toHaveBeenCalledTimes(1);
    const [points, options] = mockFit.mock.calls[0];
    expect(points).toEqual([
      { latitude: DRIVER.lat, longitude: DRIVER.lng },
      { latitude: DROPOFF.lat, longitude: DROPOFF.lng },
    ]);
    expect(options).toEqual({
      edgePadding: { top: 10 + 40, right: 32, bottom: 300 + 32, left: 32 },
      animated: true,
    });
    await act(async () => renderer.unmount());
  });

  it('fits again when the driver moves, but not for an identical position', async () => {
    const renderer = await render();
    await layoutSheet(renderer, 300);
    await act(async () => {
      renderer.update(<TrackOrderView {...BASE} driver={{ ...DRIVER }} />);
    });
    expect(mockFit).toHaveBeenCalledTimes(1);
    await act(async () => {
      renderer.update(<TrackOrderView {...BASE} driver={{ lat: 43.645, lng: -79.386 }} />);
    });
    expect(mockFit).toHaveBeenCalledTimes(2);
    await act(async () => renderer.unmount());
  });

  it('stops following once the customer drags the map', async () => {
    const renderer = await render();
    await layoutSheet(renderer, 300);
    await act(async () => map(renderer).props.onPanDrag());
    await act(async () => {
      renderer.update(<TrackOrderView {...BASE} driver={{ lat: 43.645, lng: -79.386 }} />);
    });
    expect(mockFit).toHaveBeenCalledTimes(1);
    await act(async () => renderer.unmount());
  });

  it('fits just the drop-off when no driver position is known, and nothing when neither is', async () => {
    const waiting = await render({ driver: null });
    await layoutSheet(waiting, 300);
    expect(mockFit.mock.calls[0][0]).toEqual([{ latitude: DROPOFF.lat, longitude: DROPOFF.lng }]);
    await act(async () => waiting.unmount());
    mockFit.mockClear();
    const none = await render({ driver: null, dropoff: null });
    await layoutSheet(none, 300);
    expect(mockFit).not.toHaveBeenCalled();
    await act(async () => none.unmount());
  });
});

describe('TrackOrderView: loading, error and not found', () => {
  it('shows each state with the back button, and no map', async () => {
    const onRetry = jest.fn();
    const error = await render({ status: 'error', badgeStatus: null, onRetry });
    expect(texts(error)).toContain("We couldn't load this order");
    expect(error.root.findAllByProps({ toolbarEnabled: false })).toHaveLength(0);
    expect(buttonsOf(error).some(b => b.props.accessibilityLabel === 'Back to order')).toBe(true);
    const retry = buttonsOf(error).find(b => b.props.accessibilityLabel !== 'Back to order');
    await act(async () => retry?.props.onPress());
    expect(onRetry).toHaveBeenCalledTimes(1);
    await act(async () => error.unmount());

    const missing = await render({ status: 'notFound', badgeStatus: null });
    expect(texts(missing)).toContain("We couldn't find this order.");
    await act(async () => missing.unmount());

    const loading = await render({ status: 'loading', badgeStatus: null });
    expect(texts(loading)).not.toContain('Arriving in');
    await act(async () => loading.unmount());
  });
});
