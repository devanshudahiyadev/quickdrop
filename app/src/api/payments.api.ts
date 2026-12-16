// Creates the order and its Stripe PaymentIntent on the server. The client sends product ids and quantities
// only: prices, totals and the order itself are decided by the Edge Function.
import { ApiError, GENERIC_MESSAGE, toApiError } from '@/api/errors';
import { supabase } from '@/lib/supabase';
import type { Cents } from '@/types/models';

// Re-exported so existing callers keep importing it from here
export { ApiError };

export interface CheckoutItem {
  productId: string;
  quantity: number;
}

export interface PaymentIntentResult {
  orderId: string;
  clientSecret: string;
  subtotalCents: Cents;
  deliveryFeeCents: Cents;
  taxCents: Cents;
  totalCents: Cents;
}

export async function createPaymentIntent(items: CheckoutItem[]): Promise<PaymentIntentResult> {
  const { data, error } = await supabase.functions.invoke('create-payment-intent', {
    body: { items },
  });
  if (error) {
    throw await toApiError(error);
  }
  const result = data as PaymentIntentResult | null;
  if (!result?.orderId || !result.clientSecret) {
    throw new ApiError('unknown', GENERIC_MESSAGE);
  }
  return result;
}
