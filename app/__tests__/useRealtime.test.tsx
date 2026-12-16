import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement, ReactNode } from 'react';
import { AppState } from 'react-native';
import { act } from 'react-test-renderer';
import { useRealtime } from '@/hooks/useRealtime';
import { renderHook } from './support/renderHook';

type Handler = () => void;
interface MockChannel {
  on: (type: string, filter: unknown, handler: Handler) => MockChannel;
  subscribe: (callback: (status: string) => void) => MockChannel;
}
let mockOnChange: Handler | null = null;
let mockOnStatus: ((status: string) => void) | null = null;
const mockOn = jest.fn((_type: string, _filter: unknown, handler: Handler): MockChannel => {
  mockOnChange = handler;
  return mockChannel;
});
const mockSubscribe = jest.fn((callback: (status: string) => void): MockChannel => {
  mockOnStatus = callback;
  return mockChannel;
});
const mockChannel: MockChannel = { on: mockOn, subscribe: mockSubscribe };
const mockRemoveChannel = jest.fn();
const mockChannelFactory = jest.fn((_name: string) => mockChannel);

jest.mock('@/lib/supabase', () => ({
  supabase: {
    channel: (name: string) => mockChannelFactory(name),
    removeChannel: (c: unknown) => mockRemoveChannel(c),
  },
}));

const clients: QueryClient[] = [];
const unmounts: (() => Promise<void>)[] = [];

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  clients.push(client);
  const spy = jest.spyOn(client, 'invalidateQueries').mockResolvedValue(undefined);
  const wrapper = ({ children }: { children: ReactNode }): ReactElement => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { spy, wrapper };
}

async function render(options: Parameters<typeof useRealtime>[0], wrapper: ReturnType<typeof setup>['wrapper']) {
  const hook = await renderHook(() => useRealtime(options), wrapper);
  unmounts.push(hook.unmount);
  return hook;
}

afterEach(async () => {
  await Promise.all(unmounts.splice(0).map(unmount => unmount()));
  clients.splice(0).forEach(client => client.clear());
});

beforeEach(() => {
  jest.clearAllMocks();
  mockOnChange = null;
  mockOnStatus = null;
});

describe('useRealtime', () => {
  it('listens to the table with the filter', async () => {
    const { wrapper } = setup();
    await render({ table: 'deliveries', filter: 'order_id=eq.o-1', invalidate: [['order', 'o-1']] }, wrapper);
    expect(mockOn).toHaveBeenCalledWith(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'deliveries', filter: 'order_id=eq.o-1' },
      expect.any(Function),
    );
    expect(mockSubscribe).toHaveBeenCalled();
  });

  it('leaves the filter out when there is none', async () => {
    const { wrapper } = setup();
    await render({ table: 'orders', invalidate: [['orders']] }, wrapper);
    expect(mockOn.mock.calls[0][1]).toEqual({ event: '*', schema: 'public', table: 'orders' });
  });

  it('invalidates every given key when a row changes', async () => {
    const { spy, wrapper } = setup();
    await render({ table: 'orders', invalidate: [['order', 'o-1'], ['orders']] }, wrapper);
    act(() => mockOnChange?.());
    expect(spy).toHaveBeenCalledWith({ queryKey: ['order', 'o-1'] });
    expect(spy).toHaveBeenCalledWith({ queryKey: ['orders'] });
  });

  it('refetches when the channel reconnects, but not on the first subscribe', async () => {
    const { spy, wrapper } = setup();
    await render({ table: 'orders', invalidate: [['orders']] }, wrapper);
    act(() => mockOnStatus?.('SUBSCRIBED'));
    expect(spy).not.toHaveBeenCalled();
    act(() => mockOnStatus?.('SUBSCRIBED'));
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('refetches when the app returns to the foreground', async () => {
    const { spy, wrapper } = setup();
    let onAppState: ((state: string) => void) | undefined;
    const remove = jest.fn();
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_t: string, cb: (s: string) => void) => {
      onAppState = cb;
      return { remove };
    }) as never);
    const hook = await render({ table: 'orders', invalidate: [['orders']] }, wrapper);
    act(() => onAppState?.('background'));
    expect(spy).not.toHaveBeenCalled();
    act(() => onAppState?.('active'));
    expect(spy).toHaveBeenCalledTimes(1);
    await hook.unmount();
    unmounts.pop();
    expect(remove).toHaveBeenCalled();
    jest.restoreAllMocks();
  });

  it('unsubscribes on unmount', async () => {
    const { wrapper } = setup();
    const hook = await render({ table: 'orders', invalidate: [['orders']] }, wrapper);
    await hook.unmount();
    unmounts.pop();
    expect(mockRemoveChannel).toHaveBeenCalledWith(mockChannel);
  });

  it('does not subscribe while disabled', async () => {
    const { wrapper } = setup();
    await render({ table: 'orders', invalidate: [['orders']], enabled: false }, wrapper);
    expect(mockChannelFactory).not.toHaveBeenCalled();
  });
});
