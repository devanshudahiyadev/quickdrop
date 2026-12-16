import { act } from 'react-test-renderer';
import { useNow } from '@/hooks/useNow';
import { renderHook } from './support/renderHook';

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(1_000_000);
});
afterEach(() => jest.useRealTimers());

describe('useNow', () => {
  it('starts at the current time and moves on every second', async () => {
    const { result, unmount } = await renderHook(() => useNow());
    expect(result.current).toBe(1_000_000);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(3_000);
    });
    expect(result.current).toBe(1_003_000);
    await unmount();
  });

  it('stops ticking after unmount', async () => {
    const clear = jest.spyOn(globalThis, 'clearInterval');
    const { unmount } = await renderHook(() => useNow());
    await unmount();
    expect(clear).toHaveBeenCalledTimes(1);
    clear.mockRestore();
  });
});
