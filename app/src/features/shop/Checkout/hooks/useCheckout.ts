// Checkout: create the order and PaymentIntent on the server, collect the card in PaymentSheet,
// then wait for the Stripe webhook to mark the order paid.
import { useStripe } from '@stripe/stripe-react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking } from 'react-native';
import Config from 'react-native-config';
import { getOrderStatus } from '@/api/orders.api';
import { ApiError, createPaymentIntent } from '@/api/payments.api';
import type { PaymentIntentResult } from '@/api/payments.api';
import { getProducts } from '@/api/products.api';
import { useSession } from '@/hooks/useSession';
import { stripePublishableKey } from '@/lib/stripe';
import { supabase } from '@/lib/supabase';
import { useCartStore } from '@/store/cart.store';
import type { Cents } from '@/types/models';
import {
  CHECKOUT_MESSAGES,
  MERCHANT_NAME,
  ORDER_POLL_MS,
  ORDER_WAIT_MAX_MS,
  PRODUCTS_STALE_MS,
  QUERY_KEYS,
  STRIPE_RETURN_URL,
} from '@/utils/constant';
import { money } from '@/utils/helper';

// creating: asking the server for the order and PaymentIntent
// ready: PaymentSheet is prepared; Pay opens it (also after a decline: same intent, same order)
// paying: PaymentSheet is open
// waiting: card accepted, waiting for the webhook
// timeout: no confirmation after 30 s (the payment itself went through)
// failed: the server marked the order payment_failed, which is final: Try Again starts a new order
// error: could not prepare checkout
// empty: nothing in the cart
export type CheckoutStatus =
  | 'creating'
  | 'ready'
  | 'paying'
  | 'waiting'
  | 'timeout'
  | 'failed'
  | 'error'
  | 'empty';

export interface CheckoutLine {
  id: string;
  name: string;
  qty: number;
  amountCents: Cents;
}

export interface CheckoutAlert {
  tone: 'danger' | 'info' | 'warning';
  title: string;
  message: string;
}

interface UseCheckoutOptions {
  // Called once, with the order id, when the server says the order is paid
  onPaid: (orderId: string) => void;
}

export function useCheckout({ onPaid }: UseCheckoutOptions) {
  const { initPaymentSheet, presentPaymentSheet, handleURLCallback } = useStripe();
  const { profile } = useSession();
  const queryClient = useQueryClient();
  const clearCart = useCartStore(state => state.clear);
  const { data: products } = useQuery({
    queryKey: QUERY_KEYS.products,
    queryFn: getProducts,
    staleTime: PRODUCTS_STALE_MS,
  });

  const [status, setStatus] = useState<CheckoutStatus>('creating');
  const [intent, setIntent] = useState<PaymentIntentResult | null>(null);
  // What was sent to the server (ids and quantities); names and prices are looked up at render time
  const [snapshot, setSnapshot] = useState<{ productId: string; quantity: number }[]>([]);
  const [alert, setAlert] = useState<CheckoutAlert>();
  const started = useRef(false);
  const handedOver = useRef(false);
  const orderId = intent?.orderId;

  // Item lines are display only (cached products); the server's totals drive the summary
  const lines: CheckoutLine[] = useMemo(
    () =>
      snapshot.map(({ productId, quantity }) => {
        const product = products?.find(p => p.id === productId);
        return {
          id: productId,
          name: product?.name ?? 'Item',
          qty: quantity,
          amountCents: (product?.priceCents ?? 0) * quantity,
        };
      }),
    [snapshot, products],
  );

  const prepare = useCallback(async () => {
    setAlert(undefined);
    setIntent(null);
    const items = Object.entries(useCartStore.getState().items).map(([productId, quantity]) => ({
      productId,
      quantity,
    }));
    if (items.length === 0) {
      setStatus('empty');
      return;
    }
    if (!stripePublishableKey(Config.STRIPE_PUBLISHABLE_KEY)) {
      setAlert({ tone: 'danger', title: 'Checkout unavailable', message: CHECKOUT_MESSAGES.notConfigured });
      setStatus('error');
      return;
    }
    setStatus('creating');
    try {
      const created = await createPaymentIntent(items);
      const { error } = await initPaymentSheet({
        paymentIntentClientSecret: created.clientSecret,
        merchantDisplayName: MERCHANT_NAME,
        returnURL: STRIPE_RETURN_URL,
      });
      if (error) {
        throw new ApiError('payment_sheet', error.message);
      }
      setSnapshot(items);
      setIntent(created);
      setStatus('ready');
    } catch (e) {
      const message = e instanceof ApiError ? e.message : 'Something went wrong. Please try again.';
      setAlert({ tone: 'danger', title: "Couldn't start checkout", message });
      setStatus('error');
    }
  }, [initPaymentSheet]);

  // Once on mount, even if the effect runs twice: each call creates a new order on the server
  useEffect(() => {
    if (started.current) {
      return;
    }
    started.current = true;
    prepare();
  }, [prepare]);

  // Stripe does not listen for its own return URL: hand it over while checkout is open (3-D Secure)
  useEffect(() => {
    const subscription = Linking.addEventListener('url', ({ url }) => {
      if (url.startsWith(STRIPE_RETURN_URL)) {
        handleURLCallback(url);
      }
    });
    return () => subscription.remove();
  }, [handleURLCallback]);

  // Realtime: any change to this order refreshes its status (no hand merging of rows)
  useEffect(() => {
    if (!orderId) {
      return;
    }
    const channel = supabase
      .channel(`checkout-order-${orderId}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'orders', filter: `id=eq.${orderId}` },
        () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.orderStatus(orderId) }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [orderId, queryClient]);

  const orderStatus = useQuery({
    queryKey: QUERY_KEYS.orderStatus(orderId ?? ''),
    queryFn: () => getOrderStatus(orderId as string),
    enabled: !!orderId && (status === 'paying' || status === 'waiting'),
    refetchInterval: status === 'waiting' ? ORDER_POLL_MS : false,
    gcTime: 0,
  });

  // The server's answer decides: paid opens the order, payment_failed is final
  useEffect(() => {
    const serverStatus = orderStatus.data;
    if (!orderId || !serverStatus) {
      return;
    }
    if (serverStatus === 'paid' && !handedOver.current) {
      handedOver.current = true;
      clearCart();
      onPaid(orderId);
    } else if (serverStatus === 'payment_failed') {
      setAlert({
        tone: 'danger',
        title: CHECKOUT_MESSAGES.declinedTitle,
        message: CHECKOUT_MESSAGES.failedFinal,
      });
      setStatus('failed');
    }
  }, [orderStatus.data, orderId, clearCart, onPaid]);

  // Stop waiting after 30 s; the payment is accepted, only the confirmation is late
  useEffect(() => {
    if (status !== 'waiting') {
      return;
    }
    const id = setTimeout(() => {
      setAlert({
        tone: 'warning',
        title: CHECKOUT_MESSAGES.timeoutTitle,
        message: CHECKOUT_MESSAGES.timeout,
      });
      setStatus('timeout');
    }, ORDER_WAIT_MAX_MS);
    return () => clearTimeout(id);
  }, [status]);

  const pay = useCallback(async () => {
    setAlert(undefined);
    setStatus('paying');
    const { error } = await presentPaymentSheet();
    if (!error) {
      setStatus('waiting');
      return;
    }
    // Closing the sheet is not an error. A decline keeps the same intent and order: Try Again reopens the sheet.
    if (error.code !== 'Canceled') {
      setAlert({
        tone: 'danger',
        title: CHECKOUT_MESSAGES.declinedTitle,
        message: `${error.message} ${CHECKOUT_MESSAGES.noMoneyTaken}`,
      });
    }
    setStatus('ready');
  }, [presentPaymentSheet]);

  const checkAgain = useCallback(() => {
    setAlert(undefined);
    setStatus('waiting');
  }, []);

  // The one action behind the main button, whatever the state
  const onPress = useCallback(() => {
    if (status === 'ready') {
      pay();
    } else if (status === 'timeout') {
      checkAgain();
    } else if (status === 'error' || status === 'failed') {
      prepare();
    }
  }, [status, pay, checkAgain, prepare]);

  // While waiting the info banner replaces any earlier alert; while the sheet is open there is none
  const shownAlert: CheckoutAlert | undefined =
    status === 'waiting'
      ? { tone: 'info', title: CHECKOUT_MESSAGES.confirmingTitle, message: CHECKOUT_MESSAGES.confirming }
      : status === 'paying'
      ? undefined
      : alert;
  const totalCents = intent?.totalCents ?? 0;
  const payLabel =
    status === 'waiting'
      ? 'Confirming payment'
      : status === 'timeout'
      ? 'Check Again'
      : alert?.tone === 'danger' && status !== 'error'
      ? `Try Again · ${money(totalCents)}`
      : `Pay ${money(totalCents)}`;

  return {
    status,
    lines,
    totals: intent
      ? {
          subtotalCents: intent.subtotalCents,
          deliveryFeeCents: intent.deliveryFeeCents,
          taxCents: intent.taxCents,
          totalCents: intent.totalCents,
        }
      : null,
    address: profile?.address ?? '',
    alert: shownAlert,
    payLabel,
    busy: status === 'paying' || status === 'waiting',
    payDisabled: ['creating', 'empty', 'error', 'paying', 'waiting'].includes(status),
    onPress,
  };
}
