// Driver deliveries. RLS lets a driver read only their own deliveries and those orders; the
// customer's name and the drop-off position come from driver_delivery_drops, because drivers
// cannot read profiles. The one write, advance, is the advance_delivery function: the server
// decides whether the step is allowed.
import { ApiError } from '@/api/errors';
import { supabase } from '@/lib/supabase';
import type {
  DeliveryDetailData,
  DeliveryItem,
  DeliveryStatus,
  DriverDelivery,
  GeoPoint,
} from '@/types/models';
import { DELIVERY_MESSAGES } from '@/utils/constant';
import { orderNumber } from '@/utils/helper';

interface DeliveryRow {
  id: string;
  status: DeliveryStatus;
  assigned_at: string;
  picked_up_at: string | null;
  delivered_at: string | null;
}

interface OrderPart<Item> {
  number: number;
  delivery_address: string;
  order_items: Item[] | null;
}

// orders.id is unique per delivery, so the join is one object; a one-item list is accepted too
interface Joined<Item> extends DeliveryRow {
  orders: OrderPart<Item> | OrderPart<Item>[] | null;
}

function orderOf<Item>(row: Joined<Item>): OrderPart<Item> | null {
  return (Array.isArray(row.orders) ? row.orders[0] : row.orders) ?? null;
}

interface DropRow {
  delivery_id: string;
  display_name: string;
  lat: number | null;
  lng: number | null;
}

type ActiveStatus = DriverDelivery['status'];

async function getDrops(deliveryId?: string): Promise<DropRow[]> {
  const { data, error } = await supabase.rpc(
    'driver_delivery_drops',
    deliveryId ? { p_delivery: deliveryId } : {},
  );
  if (error) {
    throw new Error(error.message);
  }
  return (data ?? []) as DropRow[];
}

const startOfToday = () => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return start.toISOString();
};

// The driver's deliveries, newest first: everything still to do, plus what was delivered today
export async function getMyDeliveries(): Promise<DriverDelivery[]> {
  const [{ data, error }, drops] = await Promise.all([
    supabase
      .from('deliveries')
      .select(
        'id, status, assigned_at, picked_up_at, delivered_at, orders(number, delivery_address, order_items(quantity))',
      )
      .or(`status.in.(assigned,picked_up),and(status.eq.delivered,delivered_at.gte.${startOfToday()})`)
      .order('assigned_at', { ascending: false }),
    getDrops(),
  ]);
  if (error) {
    throw new Error(error.message);
  }
  const names = new Map(drops.map(drop => [drop.delivery_id, drop.display_name]));
  return ((data ?? []) as unknown as Joined<{ quantity: number }>[]).flatMap(row => {
    const order = orderOf(row);
    return order
      ? [
          {
            id: row.id,
            number: orderNumber(order.number),
            status: row.status as ActiveStatus,
            address: order.delivery_address,
            customer: names.get(row.id) ?? DELIVERY_MESSAGES.customerFallback,
            itemCount: (order.order_items ?? []).reduce((sum, item) => sum + item.quantity, 0),
            assignedAt: row.assigned_at,
            deliveredAt: row.delivered_at,
          },
        ]
      : [];
  });
}

// One delivery with its order's items, or null when it cannot be read.
// A cancelled delivery is still readable; the server then gives no name or position.
export async function getDelivery(deliveryId: string): Promise<DeliveryDetailData | null> {
  const [{ data, error }, drops] = await Promise.all([
    supabase
      .from('deliveries')
      .select(
        'id, status, assigned_at, picked_up_at, delivered_at, orders(number, delivery_address, order_items(name, quantity))',
      )
      .eq('id', deliveryId)
      .maybeSingle(),
    getDrops(deliveryId),
  ]);
  if (error) {
    throw new Error(error.message);
  }
  const row = data as unknown as Joined<DeliveryItem> | null;
  const order = row ? orderOf(row) : null;
  if (!row || !order) {
    return null;
  }
  const drop = drops.find(item => item.delivery_id === deliveryId);
  const dropoff: GeoPoint | null =
    drop && drop.lat !== null && drop.lng !== null ? { lat: drop.lat, lng: drop.lng } : null;
  const items = (order.order_items ?? []).map(item => ({
    name: item.name,
    quantity: item.quantity,
  }));
  return {
    id: row.id,
    number: orderNumber(order.number),
    status: row.status,
    address: order.delivery_address,
    customer: drop?.display_name ?? null,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    items,
    dropoff,
    assignedAt: row.assigned_at,
    pickedUpAt: row.picked_up_at,
    deliveredAt: row.delivered_at,
  };
}

// Moves the delivery one step. The error code is the Postgres code advance_delivery raised
// ('network' when the request never reached the server), so the screen can word it.
export async function advance(
  deliveryId: string,
  to: 'picked_up' | 'delivered',
): Promise<void> {
  const { error } = await supabase.rpc('advance_delivery', { p_delivery: deliveryId, p_to: to });
  if (error) {
    throw new ApiError(error.code || 'network', error.message);
  }
}
