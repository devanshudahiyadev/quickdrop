import { isLocationTracking, setLocationTracking, subscribeLocationTracking } from '@/lib/trackingState';

afterEach(() => setLocationTracking(false));

describe('trackingState', () => {
  it('is off until it is switched on', () => {
    expect(isLocationTracking()).toBe(false);
    setLocationTracking(true);
    expect(isLocationTracking()).toBe(true);
  });

  it('tells listeners only when the value changes, until they unsubscribe', () => {
    const listener = jest.fn();
    const unsubscribe = subscribeLocationTracking(listener);
    setLocationTracking(true);
    setLocationTracking(true);
    expect(listener).toHaveBeenCalledTimes(1);
    setLocationTracking(false);
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
    setLocationTracking(true);
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
