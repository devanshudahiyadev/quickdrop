// UI-facing shapes used by shared components; API hooks map server rows onto these
export type Cents = number;

export type DisplayStatus =
  | 'awaiting_payment'
  | 'confirmed'
  | 'assigned'
  | 'picked_up'
  | 'delivered'
  | 'cancelled'
  | 'payment_failed';

export type Role = 'customer' | 'driver';

export type Tone = 'neutral' | 'primary' | 'warning' | 'success' | 'danger';

export type TextFieldKind = 'text' | 'email' | 'password' | 'tel';
export type AlertTone = 'danger' | 'success' | 'warning' | 'info';

export type OrderStatus =
  | 'pending_payment'
  | 'paid'
  | 'payment_failed'
  | 'cancelled';

export type DeliveryStatus = 'assigned' | 'picked_up' | 'delivered' | 'cancelled';

export type IconName =
  | 'check'
  | 'plus'
  | 'minus'
  | 'back'
  | 'chevron'
  | 'x'
  | 'alert'
  | 'info'
  | 'battery'
  | 'bolt'
  | 'bag'
  | 'box'
  | 'pin'
  | 'clock'
  | 'phone'
  | 'refresh'
  | 'card'
  | 'lock'
  | 'mail'
  | 'bell'
  | 'user'
  | 'list'
  | 'scooter';

export interface Product {
  id: string;
  name: string;
  unit?: string;
  priceCents: Cents;
  icon?: 'bag' | 'box';
}

export interface OrderSummary {
  id: string;
  number: string;
  status: DisplayStatus;
  totalCents: Cents;
  itemCount: number;
  placedAt: string;
}

export interface DeliverySummary {
  id: string;
  number: string;
  status: 'assigned' | 'picked_up' | 'delivered';
  address: string;
  customer: string;
  itemCount: number;
}

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface BatteryStatus {
  level: number;
  isLowPowerMode: boolean;
}

// Delivery times as the server stored them (ISO strings, null until the step happens)
export interface DeliveryInfo {
  status: DeliveryStatus;
  assignedAt: string;
  pickedUpAt: string | null;
  deliveredAt: string | null;
}

export interface OrderListItem {
  id: string;
  number: number;
  status: OrderStatus;
  totalCents: Cents;
  itemCount: number;
  createdAt: string;
  delivery: DeliveryInfo | null;
}

export interface OrderLineItem {
  productId: string;
  name: string;
  unitPriceCents: Cents;
  quantity: number;
}

export interface OrderDetailData {
  id: string;
  number: number;
  status: OrderStatus;
  subtotalCents: Cents;
  deliveryFeeCents: Cents;
  taxCents: Cents;
  totalCents: Cents;
  createdAt: string;
  paidAt: string | null;
  cancelledAt: string | null;
  items: OrderLineItem[];
  delivery: DeliveryInfo | null;
}
