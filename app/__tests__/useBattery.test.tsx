import { act } from 'react-test-renderer';
import { useBattery } from '@/hooks/useBattery';
import type { BatteryStatus } from '@/types/models';
import { renderHook } from './support/renderHook';

const mockGet = jest.fn();
const mockUnsubscribe = jest.fn();
let push: (status: BatteryStatus) => void;
const mockOn = jest.fn((cb: (status: BatteryStatus) => void) => {
  push = cb;
  return mockUnsubscribe;
});
jest.mock('@/native/Battery', () => ({
  UNKNOWN_BATTERY: { level: -1, isLowPowerMode: false },
  getBatteryStatus: () => mockGet(),
  onBatteryChange: (cb: (status: BatteryStatus) => void) => mockOn(cb),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockGet.mockResolvedValue({ level: 80, isLowPowerMode: false });
});

describe('useBattery', () => {
  it('is unknown until the first read, then shows the current status', async () => {
    let release!: (status: BatteryStatus) => void;
    mockGet.mockImplementation(() => new Promise<BatteryStatus>(r => (release = r)));
    const { result, unmount } = await renderHook(() => useBattery());
    expect(result.current).toEqual({ level: -1, isLowPowerMode: false });
    await act(async () => release({ level: 55, isLowPowerMode: false }));
    expect(result.current).toEqual({ level: 55, isLowPowerMode: false });
    await unmount();
  });

  it('follows live updates while mounted', async () => {
    const { result, unmount } = await renderHook(() => useBattery());
    expect(result.current.level).toBe(80);
    await act(async () => push({ level: 15, isLowPowerMode: true }));
    expect(result.current).toEqual({ level: 15, isLowPowerMode: true });
    await unmount();
  });

  it('subscribes once and unsubscribes on unmount', async () => {
    const { unmount } = await renderHook(() => useBattery());
    expect(mockOn).toHaveBeenCalledTimes(1);
    expect(mockUnsubscribe).not.toHaveBeenCalled();
    await unmount();
    expect(mockUnsubscribe).toHaveBeenCalledTimes(1);
  });

  it('ignores a read that finishes after unmount', async () => {
    let release!: (status: BatteryStatus) => void;
    mockGet.mockImplementation(() => new Promise<BatteryStatus>(r => (release = r)));
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { unmount } = await renderHook(() => useBattery());
    await unmount();
    await act(async () => release({ level: 5, isLowPowerMode: false }));
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
