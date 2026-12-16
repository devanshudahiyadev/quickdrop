import { act } from 'react-test-renderer';
import { useOpenPendingLink } from '@/hooks/useOpenPendingLink';
import { consumePendingLink, setPendingLink } from '@/navigation/pendingLink';
import { renderHook } from './support/renderHook';

let mockSession: { status: string; profile: { role: string } | null } = { status: 'ready', profile: { role: 'driver' } };
let mockReady = true;
const mockNavigate = jest.fn();

jest.mock('@/hooks/useSession', () => ({ useSession: () => mockSession }));
jest.mock('@/navigation/navigationRef', () => ({
  navigationRef: { isReady: () => mockReady, navigate: (...a: unknown[]) => mockNavigate(...a) },
}));

const unmounts: (() => Promise<void>)[] = [];
async function render() {
  const hook = await renderHook(() => useOpenPendingLink());
  unmounts.push(hook.unmount);
  return hook;
}

afterEach(async () => {
  for (const unmount of unmounts.splice(0)) {
    await unmount();
  }
});
beforeEach(() => {
  jest.clearAllMocks();
  consumePendingLink();
  mockSession = { status: 'ready', profile: { role: 'driver' } };
  mockReady = true;
});

describe('useOpenPendingLink', () => {
  it('opens a waiting delivery for a ready driver, once', async () => {
    setPendingLink({ type: 'delivery', id: 'd-1' });
    await render();
    expect(mockNavigate).toHaveBeenCalledWith('DriverApp', { screen: 'DeliveryDetail', params: { id: 'd-1' } });
    expect(consumePendingLink()).toBeNull();
  });

  it('opens a delivery as soon as the tap happens while the app is running', async () => {
    await render();
    expect(mockNavigate).not.toHaveBeenCalled();
    await act(async () => setPendingLink({ type: 'delivery', id: 'd-2' }));
    expect(mockNavigate).toHaveBeenCalledWith('DriverApp', { screen: 'DeliveryDetail', params: { id: 'd-2' } });
  });

  it('keeps the link waiting until the session is ready', async () => {
    mockSession = { status: 'loading', profile: null };
    setPendingLink({ type: 'delivery', id: 'd-1' });
    await render();
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(consumePendingLink()).toEqual({ type: 'delivery', id: 'd-1' });
  });

  it('keeps the link waiting through sign in (signed out and half signed in)', async () => {
    for (const status of ['signedOut', 'partial']) {
      mockSession = { status, profile: null };
      setPendingLink({ type: 'delivery', id: 'd-1' });
      await render();
      expect(mockNavigate).not.toHaveBeenCalled();
      expect(consumePendingLink()).not.toBeNull();
    }
  });

  it('keeps the link waiting until the navigation container is ready, then opens it from onReady', async () => {
    mockReady = false;
    setPendingLink({ type: 'delivery', id: 'd-1' });
    const { result } = await render();
    expect(mockNavigate).not.toHaveBeenCalled();
    mockReady = true;
    act(() => result.current());
    expect(mockNavigate).toHaveBeenCalledWith('DriverApp', { screen: 'DeliveryDetail', params: { id: 'd-1' } });
  });

  it('ignores a delivery link for a customer and clears it', async () => {
    mockSession = { status: 'ready', profile: { role: 'customer' } };
    setPendingLink({ type: 'delivery', id: 'd-1' });
    await render();
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(consumePendingLink()).toBeNull();
  });

  it('does nothing when no link is waiting', async () => {
    await render();
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});
