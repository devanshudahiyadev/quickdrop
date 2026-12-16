import { useDriverPush } from '@/hooks/useDriverPush';
import { renderHook } from './support/renderHook';

const mockRegister = jest.fn();
const mockListen = jest.fn();
const mockWarn = jest.fn();
jest.mock('@/lib/push', () => ({
  registerForPush: () => mockRegister(),
  listenForPush: () => mockListen(),
  warnPush: (...a: unknown[]) => mockWarn(...a),
}));

const flush = () => new Promise<void>(resolve => setTimeout(resolve, 0));

const stopRefresh = jest.fn();
const stopListening = jest.fn();
beforeEach(() => {
  jest.clearAllMocks();
  mockRegister.mockResolvedValue({ permission: 'granted', stop: stopRefresh });
  mockListen.mockReturnValue(stopListening);
});

describe('useDriverPush', () => {
  it('registers the device and starts listening once, then cleans up on unmount', async () => {
    const { unmount } = await renderHook(() => useDriverPush());
    await flush();
    expect(mockRegister).toHaveBeenCalledTimes(1);
    expect(mockListen).toHaveBeenCalledTimes(1);
    await unmount();
    expect(stopRefresh).toHaveBeenCalledTimes(1);
    expect(stopListening).toHaveBeenCalledTimes(1);
  });

  it('stops the token listener at once when it unmounts before registration finished', async () => {
    let finish!: (value: unknown) => void;
    mockRegister.mockImplementation(() => new Promise(resolve => (finish = resolve)));
    const { unmount } = await renderHook(() => useDriverPush());
    await unmount();
    expect(stopListening).toHaveBeenCalledTimes(1);
    finish({ permission: 'granted', stop: stopRefresh });
    await flush();
    expect(stopRefresh).toHaveBeenCalledTimes(1);
  });

  it('does not break the app when registration fails', async () => {
    const failure = new Error('offline');
    mockRegister.mockRejectedValue(failure);
    const { unmount } = await renderHook(() => useDriverPush());
    await flush();
    expect(mockListen).toHaveBeenCalledTimes(1);
    expect(mockWarn).toHaveBeenCalledWith('permission or channel setup', failure);
    await unmount();
  });
});
