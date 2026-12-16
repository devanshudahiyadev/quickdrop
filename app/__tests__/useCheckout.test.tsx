import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement, ReactNode } from 'react';
import { act } from 'react-test-renderer';
import { ApiError } from '@/api/payments.api';
import { useCheckout } from '@/features/shop/Checkout/hooks/useCheckout';
import { useCartStore } from '@/store/cart.store';
import { renderHook } from './support/renderHook';

const mockInit = jest.fn();
const mockPresent = jest.fn();
const mockHandleUrl = jest.fn();
const mockCreate = jest.fn();
const mockStatus = jest.fn();
const mockRemoveChannel = jest.fn();
let realtimeCallback: () => void = () => undefined;
let mockConfig: Record<string, string | undefined> = {};

jest.mock('@stripe/stripe-react-native', () => ({
  useStripe: () => ({
    initPaymentSheet: (...a: unknown[]) => mockInit(...a),
    presentPaymentSheet: (...a: unknown[]) => mockPresent(...a),
    handleURLCallback: (...a: unknown[]) => mockHandleUrl(...a),
  }),
}));
jest.mock('react-native-config', () => ({ __esModule: true, default: new Proxy({}, { get: (_t, k) => mockConfig[k as string] }) }));
jest.mock('@/api/payments.api', () => {
  const actual = jest.requireActual('@/api/payments.api');
  return { ...actual, createPaymentIntent: (...a: unknown[]) => mockCreate(...a) };
});
jest.mock('@/api/orders.api', () => ({ getOrderStatus: (...a: unknown[]) => mockStatus(...a) }));
jest.mock('@/api/products.api', () => ({
  getProducts: async () => [
    { id: 'p-1', name: 'Oat Milk', unit: '1 L', priceCents: 499 },
    { id: 'p-2', name: 'Bananas', unit: '6 pack', priceCents: 240 },
  ],
}));
jest.mock('@/hooks/useSession', () => ({ useSession: () => ({ profile: { address: '88 Queen St W, Toronto' } }) }));
jest.mock('@/lib/supabase', () => ({
  supabase: {
    channel: () => ({
      on: (_e: string, _f: unknown, cb: () => void) => {
        realtimeCallback = cb;
        return { subscribe: () => ({}) };
      },
    }),
    removeChannel: (...a: unknown[]) => mockRemoveChannel(...a),
  },
}));

const INTENT = {
  orderId: 'o-1', clientSecret: 'pi_1_secret_x',
  subtotalCents: 1238, deliveryFeeCents: 399, taxCents: 213, totalCents: 1850,
};
const clients: QueryClient[] = [];
const unmounts: (() => Promise<void>)[] = [];

async function setup(onPaid = jest.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  const wrapper = ({ children }: { children: ReactNode }): ReactElement => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const hook = await renderHook(() => useCheckout({ onPaid }), wrapper);
  unmounts.push(hook.unmount);
  await tick(5);
  return { ...hook, onPaid };
}
const tick = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); await Promise.resolve(); });
const pressPay = (r: { current: ReturnType<typeof useCheckout> }) => act(async () => { r.current.onPress(); await Promise.resolve(); });

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockConfig = { STRIPE_PUBLISHABLE_KEY: 'pk_test_abc' };
  useCartStore.getState().clear();
  useCartStore.getState().setQty('p-1', 2);
  useCartStore.getState().setQty('p-2', 1);
  mockCreate.mockResolvedValue(INTENT);
  mockInit.mockResolvedValue({});
  mockPresent.mockResolvedValue({});
  mockStatus.mockResolvedValue('pending_payment');
});
afterEach(async () => {
  await Promise.all(unmounts.splice(0).map(u => u()));
  clients.splice(0).forEach(c => c.clear());
  jest.useRealTimers();
});

describe('useCheckout: preparing', () => {
  it('creates the order once on mount with ids and quantities only, then prepares PaymentSheet exactly as specified', async () => {
    const { result } = await setup();
    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(mockCreate).toHaveBeenCalledWith([{ productId: 'p-1', quantity: 2 }, { productId: 'p-2', quantity: 1 }]);
    expect(mockInit).toHaveBeenCalledWith({
      paymentIntentClientSecret: 'pi_1_secret_x',
      merchantDisplayName: 'QuickDrop',
      returnURL: 'quickdrop://stripe-redirect',
    });
    expect(result.current.status).toBe('ready');
    expect(result.current.payLabel).toBe('Pay $18.50');
    expect(result.current.totals).toEqual({ subtotalCents: 1238, deliveryFeeCents: 399, taxCents: 213, totalCents: 1850 });
    expect(result.current.address).toBe('88 Queen St W, Toronto');
  });

  it('shows the cart lines for display, priced from the cached products', async () => {
    const { result } = await setup();
    expect(result.current.lines).toEqual([
      { id: 'p-1', name: 'Oat Milk', qty: 2, amountCents: 998 },
      { id: 'p-2', name: 'Bananas', qty: 1, amountCents: 240 },
    ]);
  });

  it('is empty, and creates nothing, when the cart is empty', async () => {
    useCartStore.getState().clear();
    const { result } = await setup();
    expect(result.current.status).toBe('empty');
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('shows the server message when the order cannot be created, and Try Again creates a fresh one', async () => {
    mockCreate.mockRejectedValueOnce(new ApiError('no_address', 'Add a delivery address to your profile first'));
    const { result } = await setup();
    expect(result.current.status).toBe('error');
    expect(result.current.alert).toMatchObject({ tone: 'danger', message: 'Add a delivery address to your profile first' });
    await pressPay(result);
    expect(mockCreate).toHaveBeenCalledTimes(2);
    expect(result.current.status).toBe('ready');
  });

  it('reports a PaymentSheet setup failure as an error', async () => {
    mockInit.mockResolvedValue({ error: { message: 'Invalid client secret' } });
    const { result } = await setup();
    expect(result.current.status).toBe('error');
  });

  it.each([[undefined], ['pk_live_abc'], ['']])('refuses to start without a test key (%p)', async key => {
    mockConfig = { STRIPE_PUBLISHABLE_KEY: key };
    const { result } = await setup();
    expect(result.current.status).toBe('error');
    expect(result.current.alert?.message).toBe('Payments are not set up in this build.');
    expect(mockCreate).not.toHaveBeenCalled();
  });
});

describe('useCheckout: paying', () => {
  it('does nothing when the sheet is closed (Canceled)', async () => {
    mockPresent.mockResolvedValue({ error: { code: 'Canceled', message: 'The payment flow has been canceled' } });
    const { result } = await setup();
    await pressPay(result);
    expect(result.current.status).toBe('ready');
    expect(result.current.alert).toBeUndefined();
    expect(result.current.payLabel).toBe('Pay $18.50');
  });

  it("a decline shows Stripe's message plus 'No money was taken.' and Try Again reopens the SAME sheet (no new order)", async () => {
    mockPresent.mockResolvedValueOnce({ error: { code: 'Failed', message: 'Your card was declined.' } });
    const { result } = await setup();
    await pressPay(result);
    expect(result.current.status).toBe('ready');
    expect(result.current.alert).toEqual({
      tone: 'danger',
      title: "Payment didn't go through",
      message: 'Your card was declined. No money was taken.',
    });
    expect(result.current.payLabel).toBe('Try Again · $18.50');
    await pressPay(result);
    expect(mockPresent).toHaveBeenCalledTimes(2);
    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(mockInit).toHaveBeenCalledTimes(1);
  });

  it('after the card is accepted it waits, shows the confirming banner and blocks a second tap', async () => {
    const { result } = await setup();
    await pressPay(result);
    expect(result.current.status).toBe('waiting');
    expect(result.current.busy).toBe(true);
    expect(result.current.payLabel).toBe('Confirming payment');
    expect(result.current.alert).toMatchObject({ tone: 'info', title: 'Payment received' });
    await pressPay(result);
    expect(mockPresent).toHaveBeenCalledTimes(1);
  });
});

describe('useCheckout: webhook confirmation', () => {
  it('polls every 3 s and, on paid, clears the cart and opens the order once', async () => {
    const { result, onPaid } = await setup();
    await pressPay(result);
    await tick(10);
    mockStatus.mockResolvedValue('paid');
    await tick(3000);
    await tick(10);
    expect(onPaid).toHaveBeenCalledWith('o-1');
    expect(onPaid).toHaveBeenCalledTimes(1);
    expect(useCartStore.getState().items).toEqual({});
  });

  it('a Realtime update refreshes the status straight away', async () => {
    const { result, onPaid } = await setup();
    await pressPay(result);
    await tick(10);
    mockStatus.mockResolvedValue('paid');
    await act(async () => { realtimeCallback(); await Promise.resolve(); });
    await tick(10);
    expect(onPaid).toHaveBeenCalledWith('o-1');
  });

  it('payment_failed from the server is final: danger alert, and Try Again creates a new order', async () => {
    const { result } = await setup();
    await pressPay(result);
    await tick(10);
    mockStatus.mockResolvedValue('payment_failed');
    await tick(3000);
    await tick(10);
    expect(result.current.status).toBe('failed');
    expect(result.current.alert).toMatchObject({ tone: 'danger', title: "Payment didn't go through" });
    expect(result.current.alert?.message).not.toMatch(/refund/i);
    mockStatus.mockResolvedValue('pending_payment');
    await pressPay(result);
    expect(mockCreate).toHaveBeenCalledTimes(2);
  });

  it('stops after 30 s with an honest message, and Check Again waits once more', async () => {
    const { result } = await setup();
    await pressPay(result);
    await tick(30000);
    expect(result.current.status).toBe('timeout');
    expect(result.current.alert).toMatchObject({ tone: 'warning', title: 'Still confirming your payment' });
    expect(result.current.payLabel).toBe('Check Again');
    const calls = mockStatus.mock.calls.length;
    await tick(9000);
    expect(mockStatus.mock.calls.length).toBe(calls);
    await pressPay(result);
    expect(result.current.status).toBe('waiting');
  });

  it('keeps the cart if the order is not paid', async () => {
    const { result } = await setup();
    await pressPay(result);
    await tick(30000);
    expect(useCartStore.getState().items).toEqual({ 'p-1': 2, 'p-2': 1 });
  });

  it('unsubscribes from the order on unmount', async () => {
    const { unmount } = await setup();
    await unmount();
    expect(mockRemoveChannel).toHaveBeenCalled();
  });
});
