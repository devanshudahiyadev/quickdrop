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
  assigned: { label: 'Mark Picked Up', icon: 'box', to: 'picked_up' },
  picked_up: { label: 'Mark Delivered', icon: 'check', to: 'delivered' },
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
  orders: ['orders'] as const,
  order: (orderId: string) => ['order', orderId] as const,
  deliveries: ['deliveries'] as const,
  delivery: (deliveryId: string) => ['delivery', deliveryId] as const,
  driverLocation: (driverId: string) => ['driver-location', driverId] as const,
  driverName: (orderId: string) => ['driver-name', orderId] as const,
  dropoff: ['dropoff'] as const,
};

// Orders
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// An unpaid order older than this is an abandoned checkout and is left out of the list
export const PENDING_HIDE_MS = 30 * 60_000;
// Orders in these states are finished and sit under the Past tab
export const PAST_STATUSES: readonly DisplayStatus[] = ['delivered', 'cancelled', 'payment_failed'];
// The customer can cancel until the driver picks the order up
export const CANCELLABLE_STATUSES: readonly DisplayStatus[] = ['confirmed', 'assigned'];
export const ORDER_SEGMENTS = [
  { value: 'current', label: 'Current' },
  { value: 'past', label: 'Past' },
] as const;
export const ORDER_HEADLINE: Record<DisplayStatus, string> = {
  awaiting_payment: 'Awaiting payment',
  confirmed: 'Order confirmed',
  assigned: 'Driver assigned',
  picked_up: 'On the way',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  payment_failed: 'Payment failed',
};
export const ORDER_SUBLINE: Record<DisplayStatus, string> = {
  awaiting_payment: "We're waiting for your payment to be confirmed.",
  confirmed: "Paid. We're finding a driver for you.",
  assigned: 'Your driver is heading to the store for your order.',
  picked_up: 'Your driver picked up your order.',
  delivered: 'Your order has been delivered.',
  cancelled: 'You cancelled this order before pickup.',
  payment_failed: 'The payment did not go through. No money was taken.',
};
export const ORDER_MESSAGES = {
  cancelTitle: 'Cancel this order?',
  cancelBody: 'You get a full refund to your card.',
  cancelKeep: 'Keep Order',
  cancelConfirm: 'Cancel Order',
  cancelledTitle: 'Order cancelled',
  cancelHint: 'You can cancel until the driver picks up your order. You get a full refund.',
  notFound: "We couldn't find this order.",
} as const;
export const ORDER_LIST_EMPTY = {
  current: { title: 'No current orders', message: 'Orders you place show up here.' },
  past: { title: 'No past orders', message: 'Delivered and cancelled orders show up here.' },
} as const;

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

// Driver deliveries
// A delivery assigned in the last minute carries the New tag
export const NEW_TAG_MS = 60_000;
export const DELIVERY_SEGMENTS = [
  { value: 'active', label: 'Active' },
  { value: 'done', label: 'Done' },
] as const;
export const DELIVERY_LIST_EMPTY = {
  active: {
    title: 'No active deliveries',
    message: 'New deliveries appear here and arrive as a notification.',
  },
  done: {
    title: 'No deliveries today',
    message: 'Deliveries you finish today show up here.',
  },
} as const;
export const DELIVERY_MESSAGES = {
  deliveredTitle: 'Delivered',
  cancelledTitle: 'Order cancelled',
  cancelled: 'This order was cancelled by the customer.',
  notFound: "We couldn't find this delivery.",
  customerFallback: 'Customer',
  navigate: 'Navigate',
} as const;
// Friendly text for the Postgres codes advance_delivery raises
export const DELIVERY_ERRORS = {
  '22023': 'This delivery was already updated. We refreshed it.',
  P0002: "We couldn't find this delivery.",
  '42501': "You can't update this delivery. Try signing in again.",
  network: "Can't reach QuickDrop. Check your connection and try again.",
  fallback: 'Something went wrong. Please try again.',
} as const;
// The small drop-off map on Delivery Detail
export const DROPOFF_MAP_HEIGHT = 200;
export const DROPOFF_MAP_DELTA = 0.01;

// Push notifications
// The channel the server names in every push (android.notification.channel_id). It must exist before the first push.
export const PUSH_CHANNEL = { id: 'deliveries', name: 'New deliveries' } as const;
// Name of the white status-bar icon in android/app/src/main/res/drawable
export const PUSH_SMALL_ICON = 'ic_notification';
export const PUSH_TYPE_NEW_DELIVERY = 'new_delivery';
export const PUSH_MESSAGES = {
  deniedTitle: 'Notifications are off',
  denied: "You won't hear about new deliveries. Turn them on in Settings.",
  openSettings: 'Open Settings',
} as const;

// Live location (driver)
export const TRACKING_CHANNEL = { id: 'tracking', name: 'Location sharing' } as const;
// At most one upload per this long, and the first upload waits for a fix
export const LOCATION_UPLOAD_MS = 5_000;
// A driver who stands still gets no new fixes (distanceFilter), so the last position is sent again this
// often. Without it the customer would see "Last seen" after STALE_AFTER_MS although the driver is fine.
export const LOCATION_HEARTBEAT_MS = 15_000;
// How often the upload timer checks whether an upload is due
export const LOCATION_TICK_MS = 1_000;
export const LOCATION_DISTANCE_FILTER_M = 15;
export const LOCATION_MESSAGES = {
  notificationTitle: 'Sharing your location',
  notificationBody: 'The customer can follow this delivery. Sharing stops when you mark it delivered.',
  bannerSharing: 'Sharing live location with the customer. Keeps running when the app is in the background.',
  offTitle: 'Live location is off',
  off: "The customer can't follow this delivery. Share your location so they can.",
  deniedOff: "Location access is blocked. Turn it on in Settings so the customer can follow this delivery.",
  shareAction: 'Share Location',
  settingsAction: 'Open Settings',
  explainerTitle: 'Share your location with the customer',
  explainerBody:
    "While you're delivering, QuickDrop shares your live position so the customer can follow the delivery. Sharing starts when you mark an order picked up and stops when it is delivered.",
  explainerAndroid: 'Next your phone will ask for location access. Choose "While using the app". Sharing keeps working when you switch apps or lock the screen.',
  explainerIos: 'Next your phone will ask for location access. Choose "Always" so sharing keeps working when you switch apps or lock the screen.',
  explainerContinue: 'Continue',
  explainerNotNow: 'Not Now',
} as const;

// Track Order (customer)
// The driver marker glides to each new position over this long
export const DRIVER_MOVE_MS = 1_000;
export const ROUTE_LINE_WIDTH = 5;
export const ROUTE_CASING_WIDTH = 9;
export const TRACK_MESSAGES = {
  waiting: 'Waiting for the driver’s location',
  arrivingIn: 'Arriving in',
  arrivalLate: 'Estimated arrival (may be late)',
  arrivalUnknown: '—',
  notFound: "We couldn't find this order.",
  backToOrder: 'Back to order',
} as const;

// The small bar at the top of a bottom sheet (design: 36 x 5)
export const SHEET_GRABBER = { width: 36, height: 5 } as const;
