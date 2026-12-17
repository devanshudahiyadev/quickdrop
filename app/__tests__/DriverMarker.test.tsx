import { View } from 'react-native';
import { act, create } from 'react-test-renderer';
import { DriverMarker } from '@/features/orders/TrackOrder/components/DriverMarker/DriverMarker';

const mockStart = jest.fn();
const mockTiming = jest.fn((..._a: unknown[]) => ({ start: mockStart }));
const mockRegions: { initial: unknown }[] = [];
jest.mock('react-native-maps', () => {
  const { View: V } = jest.requireActual('react-native');
  class AnimatedRegion {
    initial: unknown;
    constructor(initial: unknown) {
      this.initial = initial;
      mockRegions.push(this);
    }
    timing(config: unknown) {
      return mockTiming(config);
    }
  }
  return { __esModule: true, default: V, Marker: V, MarkerAnimated: V, AnimatedRegion };
});

async function render(position = { lat: 43.65, lng: -79.38 }, stale = false) {
  let renderer!: ReturnType<typeof create>;
  await act(async () => {
    renderer = create(<DriverMarker position={position} stale={stale} />);
  });
  return renderer;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockRegions.length = 0;
});

describe('DriverMarker', () => {
  it('starts at the first position and glides for one second', async () => {
    const renderer = await render();
    expect(mockRegions[0].initial).toMatchObject({ latitude: 43.65, longitude: -79.38 });
    expect(mockTiming).toHaveBeenCalledWith(
      expect.objectContaining({ latitude: 43.65, longitude: -79.38, duration: 1000, useNativeDriver: false }),
    );
    expect(mockStart).toHaveBeenCalledTimes(1);
    await act(async () => renderer.unmount());
  });

  it('glides to each new position with the same region, not a new marker', async () => {
    const renderer = await render();
    await act(async () => {
      renderer.update(<DriverMarker position={{ lat: 43.66, lng: -79.39 }} stale={false} />);
    });
    expect(mockRegions).toHaveLength(1);
    expect(mockTiming).toHaveBeenLastCalledWith(
      expect.objectContaining({ latitude: 43.66, longitude: -79.39, duration: 1000 }),
    );
    expect(mockStart).toHaveBeenCalledTimes(2);
    await act(async () => renderer.unmount());
  });

  it('does not move again when only the stale flag changes', async () => {
    const renderer = await render();
    await act(async () => {
      renderer.update(<DriverMarker position={{ lat: 43.65, lng: -79.38 }} stale />);
    });
    expect(mockStart).toHaveBeenCalledTimes(1);
    await act(async () => renderer.unmount());
  });

  it('is labelled for screen readers, and says so when the position is old', async () => {
    const fresh = await render();
    expect(fresh.root.findAllByType(View).some(n => n.props.accessibilityLabel === 'Driver')).toBe(true);
    await act(async () => fresh.unmount());
    const stale = await render({ lat: 1, lng: 1 }, true);
    expect(stale.root.findAllByType(View).some(n => n.props.accessibilityLabel === 'Driver, last known position')).toBe(true);
    await act(async () => stale.unmount());
  });
});
