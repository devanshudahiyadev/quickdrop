import { NativeModules } from 'react-native';
import { getBatteryStatus, onBatteryChange, UNKNOWN_BATTERY } from '@/native/Battery';

const mockGetStatus = jest.fn();
const mockRemove = jest.fn();
let handler: (payload: unknown) => void;
const mockAddListener = jest.fn((_event: string, cb: (payload: unknown) => void) => {
  handler = cb;
  return { remove: mockRemove };
});

jest.mock('react-native/Libraries/EventEmitter/NativeEventEmitter', () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(() => ({ addListener: mockAddListener })),
}));

const modules = NativeModules as Record<string, unknown>;

beforeEach(() => {
  jest.clearAllMocks();
  modules.BatteryModule = { getStatus: mockGetStatus };
});
afterEach(() => {
  delete modules.BatteryModule;
});

describe('getBatteryStatus', () => {
  it('returns level and Low Power Mode from the native module', async () => {
    mockGetStatus.mockResolvedValue({ level: 42, isLowPowerMode: true, extra: 'ignored' });
    expect(await getBatteryStatus()).toEqual({ level: 42, isLowPowerMode: true });
  });

  it('passes -1 (unknown, e.g. the iOS simulator) through untouched', async () => {
    mockGetStatus.mockResolvedValue({ level: -1, isLowPowerMode: false });
    expect(await getBatteryStatus()).toEqual({ level: -1, isLowPowerMode: false });
  });

  it('reports unknown, and does not throw, when the module is missing', async () => {
    delete modules.BatteryModule;
    expect(await getBatteryStatus()).toEqual(UNKNOWN_BATTERY);
    expect(UNKNOWN_BATTERY).toEqual({ level: -1, isLowPowerMode: false });
  });

  it('reports unknown, and does not throw, when the native call fails', async () => {
    mockGetStatus.mockRejectedValue(new Error('E_BATTERY'));
    expect(await getBatteryStatus()).toEqual(UNKNOWN_BATTERY);
  });
});

describe('onBatteryChange', () => {
  it('subscribes to BatteryStatusChanged and delivers the status', () => {
    const callback = jest.fn();
    onBatteryChange(callback);
    expect(mockAddListener).toHaveBeenCalledWith('BatteryStatusChanged', expect.any(Function));
    handler({ level: 15, isLowPowerMode: false, extra: 1 });
    expect(callback).toHaveBeenCalledWith({ level: 15, isLowPowerMode: false });
  });

  it('removes the native subscription when unsubscribed', () => {
    const unsubscribe = onBatteryChange(jest.fn());
    expect(mockRemove).not.toHaveBeenCalled();
    unsubscribe();
    expect(mockRemove).toHaveBeenCalledTimes(1);
  });

  it('gives each subscriber its own subscription', () => {
    const first = onBatteryChange(jest.fn());
    const second = onBatteryChange(jest.fn());
    expect(mockAddListener).toHaveBeenCalledTimes(2);
    first();
    second();
    expect(mockRemove).toHaveBeenCalledTimes(2);
  });

  it('returns a harmless unsubscribe when the module is missing', () => {
    delete modules.BatteryModule;
    const unsubscribe = onBatteryChange(jest.fn());
    expect(mockAddListener).not.toHaveBeenCalled();
    expect(() => unsubscribe()).not.toThrow();
  });
});
