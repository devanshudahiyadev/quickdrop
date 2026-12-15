import type { TextInputProps } from 'react-native';
import type {
  AlertTone,
  DisplayStatus,
  IconName,
  Role,
  TextFieldKind,
  Tone,
} from '@/types/models';

// Shared constants
export const DELIVERY_FEE_CENTS = 399;
export const LOW_BATTERY_PERCENT = 20;
export const STALE_AFTER_MS = 60_000;
export const MAX_QTY = 10;
export const DRIVER_SPEED_KMH = 25;
export const OTP_LENGTH = 6;
export const MAX_FONT_SCALE = 1.6;

// One status vocabulary for customer and driver (design system: StatusBadge)
export const STATUS_META: Record<DisplayStatus, { label: string; tone: Tone }> = {
  awaiting_payment: { label: 'Awaiting payment', tone: 'neutral' },
  confirmed: { label: 'Confirmed', tone: 'primary' },
  assigned: { label: 'Driver assigned', tone: 'primary' },
  picked_up: { label: 'On the way', tone: 'warning' },
  delivered: { label: 'Delivered', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
  payment_failed: { label: 'Payment failed', tone: 'danger' },
};

export const TIMELINE_STEPS = [
  { key: 'confirmed', label: 'Paid and confirmed' },
  { key: 'assigned', label: 'Driver assigned' },
  { key: 'picked_up', label: 'Picked up' },
  { key: 'delivered', label: 'Delivered' },
] as const;

// Product thumbnail tints, picked from the product id so a product keeps its colour
export const THUMB_TONES: readonly Tone[] = ['primary', 'warning', 'success', 'neutral'];

// Platform input hints per TextField kind (autofill, keyboard, capitalisation)
export const TEXT_FIELD_INPUT_PROPS: Record<TextFieldKind, TextInputProps> = {
  text: {},
  email: {
    keyboardType: 'email-address',
    autoCapitalize: 'none',
    autoComplete: 'email',
    textContentType: 'emailAddress',
    autoCorrect: false,
  },
  password: {
    secureTextEntry: true,
    autoCapitalize: 'none',
    autoComplete: 'password',
    textContentType: 'password',
    autoCorrect: false,
  },
  tel: {
    keyboardType: 'phone-pad',
    autoComplete: 'tel',
    textContentType: 'telephoneNumber',
  },
};

export const ALERT_TONE: Record<AlertTone, Tone> = {
  danger: 'danger',
  success: 'success',
  warning: 'warning',
  info: 'primary',
};

export const ALERT_ICON: Record<AlertTone, IconName> = {
  danger: 'alert',
  success: 'check',
  warning: 'alert',
  info: 'info',
};

export const SKELETON_LINE_WIDTHS = ['70%', '56%', '42%'] as const;

// Order of the display statuses along a delivery; the timeline reads it to mark done / current / todo
export const STATUS_ORDER: readonly DisplayStatus[] = [
  'awaiting_payment',
  'confirmed',
  'assigned',
  'picked_up',
  'delivered',
];

export const TIMELINE_STATE_WORD = {
  done: 'done',
  current: 'current',
  todo: 'not yet',
} as const;

// Mirrors the delivery state machine; the server rejects any other transition
export const DELIVERY_NEXT_ACTION = {
  assigned: { label: 'Mark Picked Up', icon: 'box' },
  picked_up: { label: 'Mark Delivered', icon: 'check' },
} as const;

// Sign in copy. Credentials errors are generic on purpose so the form does not reveal which emails have accounts.
export const AUTH_MESSAGES = {
  invalidCredentials: 'Email or password is incorrect.',
  codeNotSent: "Couldn't send the code. Try again.",
  offline: "Can't reach QuickDrop. Check your connection and try again.",
  codeWrong: 'That code is wrong or has expired.',
  timedOut: 'Your sign-in timed out. Start again.',
} as const;

// Seconds before a new phone code can be requested
export const RESEND_SECONDS = 30;

export const ROLE_LABEL: Record<Role, string> = {
  customer: 'Customer',
  driver: 'Driver',
};

// TanStack Query keys
export const QUERY_KEYS = {
  products: ['products'] as const,
  orderStatus: (orderId: string) => ['order-status', orderId] as const,
};

// Products rarely change; refetch after this long (and on app foreground)
export const PRODUCTS_STALE_MS = 5 * 60_000;

// Checkout
export const STRIPE_RETURN_URL = 'quickdrop://stripe-redirect';
export const MERCHANT_NAME = 'QuickDrop';
// After the card is accepted the webhook confirms the order: poll every 3 s, for at most 30 s
export const ORDER_POLL_MS = 3_000;
export const ORDER_WAIT_MAX_MS = 30_000;
export const CHECKOUT_MESSAGES = {
  declinedTitle: "Payment didn't go through",
  noMoneyTaken: 'No money was taken.',
  failedFinal: "We couldn't complete your payment. Try again.",
  notConfigured: 'Payments are not set up in this build.',
  confirmingTitle: 'Payment received',
  confirming: 'Waiting for confirmation from Stripe. This takes a few seconds.',
  timeoutTitle: 'Still confirming your payment',
  timeout:
    'Your payment went through, but confirmation is taking longer than usual. It will show in Orders shortly.',
} as const;
