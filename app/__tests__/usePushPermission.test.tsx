import { AppState } from 'react-native';
import { act } from 'react-test-renderer';
import { usePushPermission } from '@/hooks/usePushPermission';
import { renderHook } from './support/renderHook';

const mockGetPermission = jest.fn();
jest.mock('@/lib/push', () => ({ getPushPermission: () => mockGetPermission() }));

const flush = () => act(async () => { await new Promise<void>(resolve => setTimeout(resolve, 0)); });

let onChange: ((state: string) => void) | undefined;
const mockRemove = jest.fn();
beforeEach(() => {
  jest.clearAllMocks();
  mockGetPermission.mockResolvedValue('granted');
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_t: string, cb: (s: string) => void) => {
    onChange = cb;
    return { remove: mockRemove };
  }) as never);
});
afterEach(() => jest.restoreAllMocks());

describe('usePushPermission', () => {
  it('is unknown until the permission has been read, then reports it', async () => {
    let answer!: (value: string) => void;
    mockGetPermission.mockImplementation(() => new Promise<string>(resolve => (answer = resolve)));
    const { result, unmount } = await renderHook(() => usePushPermission());
    expect(result.current).toBe('unknown');
    await act(async () => answer('granted'));
    expect(result.current).toBe('granted');
    await unmount();
  });

  it('reports a denied permission', async () => {
    mockGetPermission.mockResolvedValue('denied');
    const { result, unmount } = await renderHook(() => usePushPermission());
    await flush();
    expect(result.current).toBe('denied');
    await unmount();
  });

  it('checks again when the app returns to the foreground (for example from Settings)', async () => {
    mockGetPermission.mockResolvedValue('denied');
    const { result, unmount } = await renderHook(() => usePushPermission());
    await flush();
    expect(result.current).toBe('denied');
    mockGetPermission.mockResolvedValue('granted');
    act(() => onChange?.('background'));
    await flush();
    expect(result.current).toBe('denied');
    act(() => onChange?.('active'));
    await flush();
    expect(result.current).toBe('granted');
    await unmount();
  });

  it('stays unknown if the check fails, and stops listening on unmount', async () => {
    mockGetPermission.mockRejectedValue(new Error('x'));
    const { result, unmount } = await renderHook(() => usePushPermission());
    await flush();
    expect(result.current).toBe('unknown');
    await unmount();
    expect(mockRemove).toHaveBeenCalled();
  });
});
