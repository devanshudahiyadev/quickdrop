// Orders (RLS lets a customer read only their own). Status and money are only ever read here;
// the one write, cancel, goes through the cancel-order Edge Function.
import { toApiError } from '@/api/errors';
import { supabase } from '@/lib/supabase';
import type {
  DeliveryInfo,
  DeliveryStatus,
  OrderDetailData,
  OrderLineItem,
  OrderListItem,
  OrderStatus,
} from '@/types/models';

export type ServerOrderStatus = OrderStatus;

interface DeliveryRow {
  driver_id: string;
  status: DeliveryStatus;
  assigned_at: string;
  picked_up_at: string | null;
  delivered_at: string | null;
}

interface OrderListRow {
  id: string;
  number: number;
  status: OrderStatus;
  total_cents: number;
  created_at: string;
  deliveries: DeliveryRow | DeliveryRow[] | null;
  order_items: { quantity: number }[] | null;
}

interface OrderDetailRow {
  id: string;
  number: number;
  status: OrderStatus;
  subtotal_cents: number;
  delivery_fee_cents: number;
  tax_cents: number;
  total_cents: number;
  created_at: string;
  paid_at: string | null;
  cancelled_at: string | null;
  deliveries: DeliveryRow | DeliveryRow[] | null;
  order_items:
    | { product_id: string; name: string; unit_price_cents: number; quantity: number }[]
    | null;
}

// deliveries.order_id is unique, so the join comes back as one object; accept a one-item list too
function toDelivery(value: DeliveryRow | DeliveryRow[] | null): DeliveryInfo | null {
  const row = Array.isArray(value) ? value[0] : value;
  if (!row) {
    return null;
  }
  return {
    driverId: row.driver_id,
    status: row.status,
    assignedAt: row.assigned_at,
    pickedUpAt: row.picked_up_at,
    deliveredAt: row.delivered_at,
  };
}

// Current status of one order, or null when it cannot be read
export async function getOrderStatus(orderId: string): Promise<ServerOrderStatus | null> {
  const { data, error } = await supabase
    .from('orders')
    .select('status')
    .eq('id', orderId)
    .maybeSingle();
  if (error) {
    throw new Error(error.message);
  }
  return (data as { status: ServerOrderStatus } | null)?.status ?? null;
}

// The customer's orders, newest first, each with its delivery
export async function getMyOrders(): Promise<OrderListItem[]> {
  const { data, error } = await supabase
    .from('orders')
    .select('*, deliveries(*), order_items(quantity)')
    .order('created_at', { ascending: false });
  if (error) {
    throw new Error(error.message);
  }
  const rows = (data ?? []) as OrderListRow[];
  return rows.map(row => ({
    id: row.id,
    number: row.number,
    status: row.status,
    totalCents: row.total_cents,
    itemCount: (row.order_items ?? []).reduce((sum, item) => sum + item.quantity, 0),
    createdAt: row.created_at,
    delivery: toDelivery(row.deliveries),
  }));
}

// One order with its items and delivery, or null when it cannot be read
export async function getOrder(orderId: string): Promise<OrderDetailData | null> {
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(*), deliveries(*)')
    .eq('id', orderId)
    .maybeSingle();
  if (error) {
    throw new Error(error.message);
  }
  const row = data as OrderDetailRow | null;
  if (!row) {
    return null;
  }
  const items: OrderLineItem[] = (row.order_items ?? []).map(item => ({
    productId: item.product_id,
    name: item.name,
    unitPriceCents: item.unit_price_cents,
    quantity: item.quantity,
  }));
  return {
    id: row.id,
    number: row.number,
    status: row.status,
    subtotalCents: row.subtotal_cents,
    deliveryFeeCents: row.delivery_fee_cents,
    taxCents: row.tax_cents,
    totalCents: row.total_cents,
    createdAt: row.created_at,
    paidAt: row.paid_at,
    cancelledAt: row.cancelled_at,
    items,
    delivery: toDelivery(row.deliveries),
  };
}

// The server decides whether the order can still be cancelled and issues the refund.
// A 409 comes back as an ApiError carrying the server's own message.
export async function cancelOrder(orderId: string): Promise<void> {
  const { error } = await supabase.functions.invoke('cancel-order', { body: { orderId } });
  if (error) {
    throw await toApiError(error);
  }
}
