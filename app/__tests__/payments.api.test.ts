import {
  FunctionsFetchError,
  FunctionsHttpError,
  FunctionsRelayError,
} from '@supabase/supabase-js';
import { ApiError, createPaymentIntent } from '@/api/payments.api';

const mockInvoke = jest.fn();
jest.mock('@/lib/supabase', () => ({
  supabase: { functions: { invoke: (...a: unknown[]) => mockInvoke(...a) } },
}));

const RESULT = {
  orderId: 'o-1',
  clientSecret: 'pi_1_secret_x',
  subtotalCents: 1347,
  deliveryFeeCents: 399,
  taxCents: 226,
  totalCents: 1972,
};
const ITEMS = [{ productId: 'p-1', quantity: 2 }];

const httpError = (body: unknown, status = 400) =>
  new FunctionsHttpError(new Response(JSON.stringify(body), { status }));

beforeEach(() => jest.clearAllMocks());

describe('createPaymentIntent', () => {
  it('invokes the function with product ids and quantities only', async () => {
    mockInvoke.mockResolvedValue({ data: RESULT, error: null });
    await createPaymentIntent(ITEMS);
    expect(mockInvoke).toHaveBeenCalledWith('create-payment-intent', { body: { items: ITEMS } });
    expect(JSON.stringify(mockInvoke.mock.calls[0][1])).not.toMatch(/price|cents|total/i);
  });

  it('returns the order id, the client secret and the four server totals', async () => {
    mockInvoke.mockResolvedValue({ data: RESULT, error: null });
    await expect(createPaymentIntent(ITEMS)).resolves.toEqual(RESULT);
  });

  it('maps a server error body to { code, message }', async () => {
    mockInvoke.mockResolvedValue({
      data: null,
      error: httpError({ error: { code: 'no_address', message: 'Add a delivery address to your profile first' } }),
    });
    const failure = await createPaymentIntent(ITEMS).catch(e => e);
    expect(failure).toBeInstanceOf(ApiError);
    expect(failure).toMatchObject({ code: 'no_address', message: 'Add a delivery address to your profile first' });
  });

  it('keeps the provider error code the server sends', async () => {
    mockInvoke.mockResolvedValue({
      data: null,
      error: httpError({ error: { code: 'payment_provider_error', message: 'Could not start the payment. Please try again.' } }, 502),
    });
    await expect(createPaymentIntent(ITEMS)).rejects.toMatchObject({ code: 'payment_provider_error' });
  });

  it('maps an unreadable error body to a generic unknown error', async () => {
    mockInvoke.mockResolvedValue({
      data: null,
      error: new FunctionsHttpError(new Response('<html>oops</html>', { status: 500 })),
    });
    await expect(createPaymentIntent(ITEMS)).rejects.toMatchObject({ code: 'unknown' });
  });

  it('maps a network failure to network', async () => {
    mockInvoke.mockResolvedValue({ data: null, error: new FunctionsFetchError(new Error('offline')) });
    await expect(createPaymentIntent(ITEMS)).rejects.toMatchObject({ code: 'network' });
  });

  it('maps a relay failure to unavailable', async () => {
    mockInvoke.mockResolvedValue({ data: null, error: new FunctionsRelayError(new Error('relay')) });
    await expect(createPaymentIntent(ITEMS)).rejects.toMatchObject({ code: 'unavailable' });
  });

  it('never leaks a raw exception message', async () => {
    mockInvoke.mockResolvedValue({ data: null, error: new Error('SELECT secret FROM x') });
    const failure = await createPaymentIntent(ITEMS).catch(e => e);
    expect(failure.message).not.toMatch(/SELECT|secret/);
  });

  it('rejects a response without an order id or client secret', async () => {
    mockInvoke.mockResolvedValue({ data: { orderId: 'o-1' }, error: null });
    await expect(createPaymentIntent(ITEMS)).rejects.toMatchObject({ code: 'unknown' });
    mockInvoke.mockResolvedValue({ data: null, error: null });
    await expect(createPaymentIntent(ITEMS)).rejects.toMatchObject({ code: 'unknown' });
  });
});
