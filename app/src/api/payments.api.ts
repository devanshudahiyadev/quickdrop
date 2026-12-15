// Creates the order and its Stripe PaymentIntent on the server. The client sends product ids and quantities
// only: prices, totals and the order itself are decided by the Edge Function.
import {
  FunctionsFetchError,
  FunctionsHttpError,
  FunctionsRelayError,
} from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import type { Cents } from '@/types/models';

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

// Errors as { code, message }, the shape every Edge Function uses
export class ApiError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

const GENERIC_MESSAGE = 'Something went wrong. Please try again.';

async function toApiError(error: unknown): Promise<ApiError> {
  if (error instanceof FunctionsHttpError) {
    try {
      const body = (await (error.context as Response).json()) as {
        error?: { code?: string; message?: string };
      };
      if (body.error?.code && body.error.message) {
        return new ApiError(body.error.code, body.error.message);
      }
    } catch {
      // Unreadable body: fall through to the generic error
    }
    return new ApiError('unknown', GENERIC_MESSAGE);
  }
  if (error instanceof FunctionsFetchError) {
    return new ApiError('network', "Can't reach QuickDrop. Check your connection and try again.");
  }
  if (error instanceof FunctionsRelayError) {
    return new ApiError('unavailable', 'QuickDrop is unavailable right now. Please try again.');
  }
  return new ApiError('unknown', GENERIC_MESSAGE);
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
