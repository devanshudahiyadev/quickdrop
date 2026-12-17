// Shared helpers (pure)
import {
  CANCELLABLE_STATUSES,
  DELIVERY_ERRORS,
  DRIVER_SPEED_KMH,
  LOW_BATTERY_PERCENT,
  MONTHS,
  NEW_TAG_MS,
  PAST_STATUSES,
  PUSH_TYPE_NEW_DELIVERY,
  PENDING_HIDE_MS,
  STALE_AFTER_MS,
  THUMB_TONES,
} from '@/utils/constant';
import type { MapStyleElement } from 'react-native-maps';
import type { PendingLink } from '@/navigation/pendingLink';
import type { Colors } from '@/theme';
import type {
  BatteryStatus,
  Cents,
  DeliveryStatus,
  DisplayStatus,
  GeoPoint,
  OrderListItem,
  OrderStatus,
  Tone,
} from '@/types/models';

const EARTH_RADIUS_KM = 6371;

// "$1,234.50" from 123450. Formatting happens only at the edge; amounts stay integer cents.
export function money(cents: Cents): string {
  const amount = Number.isFinite(cents) ? cents / 100 : 0;
  return `$${amount.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
}

// One status for both roles: a delivery's status wins, otherwise the order's.
export function displayStatus(
  order: { status: OrderStatus },
  delivery?: { status: DeliveryStatus } | null,
): DisplayStatus {
  if (delivery) {
    return delivery.status;
  }
  switch (order.status) {
    case 'pending_payment':
      return 'awaiting_payment';
    case 'paid':
      return 'confirmed';
    default:
      return order.status;
  }
}

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

// Straight-line distance at DRIVER_SPEED_KMH, rounded up, never below one minute.
export function etaMinutes(from: GeoPoint, to: GeoPoint): number {
  const dLat = toRadians(to.lat - from.lat);
  const dLng = toRadians(to.lng - from.lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(from.lat)) *
      Math.cos(toRadians(to.lat)) *
      Math.sin(dLng / 2) ** 2;
  const km = 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
  return Math.max(1, Math.ceil((km / DRIVER_SPEED_KMH) * 60));
}

// `now` is passed in so callers (and tests) control the clock. An unreadable date counts as stale.
export function isStale(recordedAt: string, now: Date | number): boolean {
  const recorded = Date.parse(recordedAt);
  if (Number.isNaN(recorded)) {
    return true;
  }
  const nowMs = typeof now === 'number' ? now : now.getTime();
  return nowMs - recorded > STALE_AFTER_MS;
}

// Level -1 means unknown (iOS simulator): never treated as low.
export function needsBatteryWarning(status: BatteryStatus): boolean {
  const low = status.level >= 0 && status.level < LOW_BATTERY_PERCENT;
  return low || status.isLowPowerMode;
}

// Links that open turn-by-turn directions to a point in the phone's maps app. `primary` is the app's own
// scheme; `fallback` is a web link that works when no app handles it (the browser, or Apple Maps on the web).
export function navigationUrls(
  platform: 'ios' | 'android',
  lat: number,
  lng: number,
): { primary: string; fallback: string } {
  const point = `${lat},${lng}`;
  return platform === 'ios'
    ? { primary: `maps://?daddr=${point}`, fallback: `https://maps.apple.com/?daddr=${point}` }
    : {
        primary: `google.navigation:q=${point}`,
        fallback: `https://www.google.com/maps/dir/?api=1&destination=${point}`,
      };
}

// "+15550100001" -> "+1 •••• •••• 0001" (same shape as the database's masked phone)
export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) {
    return '••••';
  }
  const last4 = digits.slice(-4);
  const country = digits.length > 10 ? `+${digits.slice(0, digits.length - 10)} ` : '';
  return `${country}•••• •••• ${last4}`;
}

// "1 item" / "3 items"
export function itemsLabel(count: number): string {
  return `${count} ${count === 1 ? 'item' : 'items'}`;
}

// Same product id always gives the same tint
export function thumbToneFor(id: string): Tone {
  const last = id.charCodeAt(id.length - 1) || 0;
  return THUMB_TONES[last % THUMB_TONES.length];
}

// Soft fill, matching ink and strong accent for a status tone (callers also show a word, never colour alone)
export function toneColors(
  colors: Colors,
  tone: Tone,
): { background: string; text: string; accent: string } {
  switch (tone) {
    case 'primary':
      return { background: colors.primarySoft, text: colors.primaryInk, accent: colors.primary };
    case 'warning':
      return { background: colors.warningSoft, text: colors.warningInk, accent: colors.warning };
    case 'success':
      return { background: colors.successSoft, text: colors.successInk, accent: colors.success };
    case 'danger':
      return { background: colors.dangerSoft, text: colors.dangerInk, accent: colors.danger };
    default:
      return { background: colors.neutralSoft, text: colors.neutralInk, accent: colors.inkSubtle };
  }
}

// 24 -> "0:24", 90 -> "1:30"
export function formatCountdown(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
}

// "QD-1044"
export function orderNumber(number: number): string {
  return `QD-${number}`;
}

export function isPastStatus(status: DisplayStatus): boolean {
  return PAST_STATUSES.includes(status);
}

// Shown only to hide the buttons; the server decides whether a cancel is allowed
export function isCancellable(status: DisplayStatus): boolean {
  return CANCELLABLE_STATUSES.includes(status);
}

// An unpaid order that was never completed; `now` is passed in so callers control the clock
export function isAbandonedPending(
  order: Pick<OrderListItem, 'status' | 'createdAt'>,
  now: Date | number,
): boolean {
  if (order.status !== 'pending_payment') {
    return false;
  }
  const created = Date.parse(order.createdAt);
  const nowMs = typeof now === 'number' ? now : now.getTime();
  return Number.isNaN(created) || nowMs - created > PENDING_HIDE_MS;
}

// "6:12 pm" in the device's time zone; an unreadable date gives ''
export function formatClock(iso: string | null | undefined): string {
  const date = iso ? new Date(iso) : null;
  if (!date || Number.isNaN(date.getTime())) {
    return '';
  }
  const hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours % 12 || 12}:${minutes} ${hours < 12 ? 'am' : 'pm'}`;
}

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

// "Today 6:12 pm" / "Yesterday" / "Dec 9"
export function formatPlacedAt(iso: string, now: Date | number): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const today = new Date(now);
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (sameDay(date, today)) {
    return `Today ${formatClock(iso)}`;
  }
  if (sameDay(date, yesterday)) {
    return 'Yesterday';
  }
  return `${MONTHS[date.getMonth()]} ${date.getDate()}`;
}

// Assigned in the last minute (a small clock skew counts as new)
export function isNewDelivery(assignedAt: string, now: Date | number): boolean {
  const assigned = Date.parse(assignedAt);
  if (Number.isNaN(assigned)) {
    return false;
  }
  const nowMs = typeof now === 'number' ? now : now.getTime();
  return nowMs - assigned < NEW_TAG_MS;
}

// Same calendar day in the device's time zone
export function isDeliveredToday(deliveredAt: string | null, now: Date | number): boolean {
  if (!deliveredAt) {
    return false;
  }
  const delivered = new Date(deliveredAt);
  return !Number.isNaN(delivered.getTime()) && sameDay(delivered, new Date(now));
}

// "Sam Taylor" -> "Sam T."; one word is kept as it is
export function shortName(fullName: string): string {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) {
    return words[0] ?? '';
  }
  return `${words[0]} ${words[words.length - 1][0].toUpperCase()}.`;
}

// Postgres codes come from advance_delivery; 'network' is set by the API for a failed request
export function deliveryErrorMessage(code: string): string {
  return code in DELIVERY_ERRORS
    ? DELIVERY_ERRORS[code as keyof typeof DELIVERY_ERRORS]
    : DELIVERY_ERRORS.fallback;
}

// The delivery a push points at, or null for any other message. Push data comes from outside the app,
// so only the one known shape is accepted.
export function deliveryLinkFrom(data: unknown): PendingLink | null {
  if (typeof data !== 'object' || data === null) {
    return null;
  }
  const { type, deliveryId } = data as Record<string, unknown>;
  if (type !== PUSH_TYPE_NEW_DELIVERY || typeof deliveryId !== 'string' || deliveryId === '') {
    return null;
  }
  return { type: 'delivery', id: deliveryId };
}

// "4 s" under a minute, "2 min" after; an unreadable or future time counts as 0 s
export function agoLabel(recordedAt: string, now: Date | number): string {
  const recorded = Date.parse(recordedAt);
  const nowMs = typeof now === 'number' ? now : now.getTime();
  const seconds = Number.isNaN(recorded) ? 0 : Math.max(0, Math.floor((nowMs - recorded) / 1000));
  return seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min`;
}

// "Sam T." -> "ST"; one word gives one letter
export function initialsOf(name: string): string {
  return name
    .replace(/\./g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(word => word[0].toUpperCase())
    .join('');
}

// Google map style (Android) from the theme's map tokens, so light and dark both match the design's map.
// Apple Maps (iOS) ignores it and follows userInterfaceStyle instead.
export function mapStyle(colors: Colors): MapStyleElement[] {
  const fill = (featureType: string, color: string) => ({
    featureType,
    elementType: 'geometry',
    stylers: [{ color }],
  });
  return [
    fill('landscape', colors.mapLand),
    fill('road', colors.mapRoad),
    fill('water', colors.mapWater),
    fill('poi.park', colors.mapPark),
    { elementType: 'labels.text.fill', stylers: [{ color: colors.inkMuted }] },
    { elementType: 'labels.text.stroke', stylers: [{ color: colors.mapLand }] },
    { featureType: 'poi', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
    { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  ];
}
