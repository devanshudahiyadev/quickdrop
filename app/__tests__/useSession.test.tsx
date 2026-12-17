import type { ReactElement, ReactNode } from 'react';
import { act } from 'react-test-renderer';
import { SessionProvider, useSession } from '@/hooks/useSession';
import { queryClient } from '@/lib/queryClient';
import { useCartStore } from '@/store/cart.store';
import { renderHook } from './support/renderHook';

type AuthListener = (event: string, session: unknown) => void;

const mockRpc = jest.fn();
const mockMaybeSingle = jest.fn();
const mockSignOut = jest.fn();
const mockUnregisterPush = jest.fn();
const mockStopSharing = jest.fn();
let listener: AuthListener;
const mockUnsubscribe = jest.fn();

jest.mock('@/lib/location', () => ({ stopSharing: () => mockStopSharing() }));
jest.mock('@/lib/push', () => ({ unregisterPush: () => mockUnregisterPush() }));
jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      onAuthStateChange: (cb: AuthListener) => {
        listener = cb;
        return { data: { subscription: { unsubscribe: mockUnsubscribe } } };
      },
      signOut: (...args: unknown[]) => mockSignOut(...args),
    },
    rpc: (...args: unknown[]) => mockRpc(...args),
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: () => mockMaybeSingle() }) }),
    }),
  },
}));

const session = (token: string) => ({ access_token: token, user: { id: 'u-1' } });
const wrapper = ({ children }: { children: ReactNode }): ReactElement => (
  <SessionProvider>{children}</SessionProvider>
);
const emit = (event: string, value: unknown) =>
  act(async () => {
    listener(event, value);
  });

beforeEach(() => {
  jest.clearAllMocks();
  useCartStore.getState().clear();
  queryClient.clear();
  mockSignOut.mockResolvedValue({ error: null });
  mockUnregisterPush.mockResolvedValue(undefined);
  mockStopSharing.mockResolvedValue(undefined);
});

describe('useSession', () => {
  it('is loading until the stored session has been read', async () => {
    const { result } = await renderHook(() => useSession(), wrapper);
    expect(result.current.status).toBe('loading');
    expect(result.current.profile).toBeNull();
  });

  it('is signedOut with no session and never asks the server', async () => {
    const { result } = await renderHook(() => useSession(), wrapper);
    await emit('INITIAL_SESSION', null);
    expect(result.current.status).toBe('signedOut');
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('stays out of loading when a session appears mid sign in, before the server check answers', async () => {
    const { result } = await renderHook(() => useSession(), wrapper);
    await emit('INITIAL_SESSION', null);
    expect(result.current.status).toBe('signedOut');

    let answer!: (value: unknown) => void;
    mockRpc.mockImplementation(() => new Promise(resolve => (answer = resolve)));
    await emit('SIGNED_IN', session('password-token'));
    // The check is still pending: the Sign In screen must not be replaced by a splash
    expect(result.current.status).toBe('partial');

    await act(async () => answer({ data: false, error: null }));
    expect(result.current.status).toBe('partial');
  });

  it('is partial after the password step: a session exists but the phone step is missing', async () => {
    mockRpc.mockResolvedValue({ data: false, error: null });
    const { result } = await renderHook(() => useSession(), wrapper);
    await emit('SIGNED_IN', session('password-token'));
    expect(result.current.status).toBe('partial');
    expect(result.current.profile).toBeNull();
    expect(mockMaybeSingle).not.toHaveBeenCalled();
  });

  it('is ready with the role from the profiles table once fully signed in', async () => {
    mockRpc.mockResolvedValue({ data: true, error: null });
    mockMaybeSingle.mockResolvedValue({
      data: { id: 'u-1', role: 'driver', full_name: 'Sam T.', address: '100 King St W, Toronto' },
      error: null,
    });
    const { result } = await renderHook(() => useSession(), wrapper);
    await emit('SIGNED_IN', session('otp-token'));
    expect(mockRpc).toHaveBeenCalledWith('is_fully_signed_in');
    expect(result.current.status).toBe('ready');
    expect(result.current.profile).toEqual({
      id: 'u-1',
      role: 'driver',
      fullName: 'Sam T.',
      address: '100 King St W, Toronto',
    });
  });

  it('gives an empty address when the profile has none', async () => {
    mockRpc.mockResolvedValue({ data: true, error: null });
    mockMaybeSingle.mockResolvedValue({
      data: { id: 'u-1', role: 'customer', full_name: 'M', address: null },
      error: null,
    });
    const { result } = await renderHook(() => useSession(), wrapper);
    await emit('SIGNED_IN', session('otp-token'));
    expect(result.current.profile?.address).toBe('');
  });

  it('moves from partial to ready when the phone step completes (new token, same user)', async () => {
    mockRpc.mockResolvedValueOnce({ data: false, error: null });
    const { result } = await renderHook(() => useSession(), wrapper);
    await emit('SIGNED_IN', session('password-token'));
    expect(result.current.status).toBe('partial');

    mockRpc.mockResolvedValue({ data: true, error: null });
    mockMaybeSingle.mockResolvedValue({
      data: { id: 'u-1', role: 'customer', full_name: 'Maya R.' },
      error: null,
    });
    await emit('SIGNED_IN', session('otp-token'));
    expect(result.current.status).toBe('ready');
    expect(result.current.profile?.role).toBe('customer');
  });

  it.each([
    ['an unknown role', { data: { id: 'u-1', role: 'admin', full_name: 'X' }, error: null }],
    ['a missing profile', { data: null, error: null }],
    ['a failed profile read', { data: null, error: { message: 'boom' } }],
  ])('is error, never a guessed role, for %s', async (_name, profileResult) => {
    mockRpc.mockResolvedValue({ data: true, error: null });
    mockMaybeSingle.mockResolvedValue(profileResult);
    const { result } = await renderHook(() => useSession(), wrapper);
    await emit('SIGNED_IN', session('otp-token'));
    expect(result.current.status).toBe('error');
    expect(result.current.profile).toBeNull();
  });

  it('is error when the access check itself fails (network)', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: 'offline' } });
    const { result } = await renderHook(() => useSession(), wrapper);
    await emit('SIGNED_IN', session('t'));
    expect(result.current.status).toBe('error');
  });

  it('refresh() reports whether the user is fully signed in', async () => {
    mockRpc.mockResolvedValue({ data: false, error: null });
    const { result } = await renderHook(() => useSession(), wrapper);
    await emit('SIGNED_IN', session('password-token'));

    mockRpc.mockResolvedValue({ data: true, error: null });
    mockMaybeSingle.mockResolvedValue({
      data: { id: 'u-1', role: 'customer', full_name: 'M' },
      error: null,
    });
    let ok = false;
    await act(async () => {
      ok = await result.current.refresh();
    });
    expect(ok).toBe(true);
    expect(result.current.status).toBe('ready');
  });

  it('refresh() is false with no session', async () => {
    const { result } = await renderHook(() => useSession(), wrapper);
    await emit('INITIAL_SESSION', null);
    let ok = true;
    await act(async () => {
      ok = await result.current.refresh();
    });
    expect(ok).toBe(false);
  });

  it('signs out with local scope so another device keeps its session', async () => {
    const { result } = await renderHook(() => useSession(), wrapper);
    await act(async () => {
      await result.current.signOut();
    });
    expect(mockSignOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it("retires a driver's push registration before ending the session", async () => {
    mockRpc.mockResolvedValue({ data: true, error: null });
    mockMaybeSingle.mockResolvedValue({
      data: { id: 'u-1', role: 'driver', full_name: 'Sam T.', address: '' },
      error: null,
    });
    const { result } = await renderHook(() => useSession(), wrapper);
    await emit('SIGNED_IN', session('otp-token'));
    const order: string[] = [];
    mockStopSharing.mockImplementation(async () => {
      order.push('stopSharing');
    });
    mockUnregisterPush.mockImplementation(async () => {
      order.push('unregister');
    });
    mockSignOut.mockImplementation(async () => {
      order.push('signOut');
    });
    await act(async () => {
      await result.current.signOut();
    });
    expect(order).toEqual(['stopSharing', 'unregister', 'signOut']);
  });

  it('does not touch push for a customer or a session that is not fully signed in', async () => {
    mockRpc.mockResolvedValue({ data: true, error: null });
    mockMaybeSingle.mockResolvedValue({
      data: { id: 'u-1', role: 'customer', full_name: 'Maya R.', address: '' },
      error: null,
    });
    const { result } = await renderHook(() => useSession(), wrapper);
    await emit('SIGNED_IN', session('otp-token'));
    await act(async () => {
      await result.current.signOut();
    });
    expect(mockUnregisterPush).not.toHaveBeenCalled();
    expect(mockStopSharing).not.toHaveBeenCalled();
    expect(mockSignOut).toHaveBeenCalled();
  });

  it('returns to signedOut when the session ends', async () => {
    mockRpc.mockResolvedValue({ data: false, error: null });
    const { result } = await renderHook(() => useSession(), wrapper);
    await emit('SIGNED_IN', session('t'));
    await emit('SIGNED_OUT', null);
    expect(result.current.status).toBe('signedOut');
  });

  it('clears the cart and the cached data on sign out, so the next user starts clean', async () => {
    mockRpc.mockResolvedValue({ data: false, error: null });
    const { result } = await renderHook(() => useSession(), wrapper);
    await emit('SIGNED_IN', session('t'));
    useCartStore.getState().setQty('oat', 3);
    queryClient.setQueryData(['products'], [{ id: 'oat' }]);

    await emit('SIGNED_OUT', null);
    expect(result.current.status).toBe('signedOut');
    expect(useCartStore.getState().items).toEqual({});
    expect(queryClient.getQueryData(['products'])).toBeUndefined();
  });

  it('keeps the cart on a token refresh', async () => {
    mockRpc.mockResolvedValue({ data: false, error: null });
    await renderHook(() => useSession(), wrapper);
    await emit('SIGNED_IN', session('t1'));
    useCartStore.getState().setQty('oat', 2);
    await emit('TOKEN_REFRESHED', session('t2'));
    expect(useCartStore.getState().items).toEqual({ oat: 2 });
  });

  it('unsubscribes on unmount', async () => {
    const { unmount } = await renderHook(() => useSession(), wrapper);
    await unmount();
    expect(mockUnsubscribe).toHaveBeenCalled();
  });

  it('refuses to be used outside the provider', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(renderHook(() => useSession())).rejects.toThrow('inside <SessionProvider>');
    spy.mockRestore();
  });
});
