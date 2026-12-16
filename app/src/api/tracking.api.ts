// What Track Order reads: the driver's last position, the driver's name, and where the order goes.
// RLS lets a customer read the position only while their order's delivery is picked up.
import { supabase } from '@/lib/supabase';
import type { GeoPoint } from '@/types/models';

export interface DriverLocation extends GeoPoint {
  // Set by the server on every write, so it is one clock for every phone
  recordedAt: string;
}

// The driver's last known position, or null when none has been sent yet (or RLS hides it)
export async function getDriverLocation(driverId: string): Promise<DriverLocation | null> {
  const { data, error } = await supabase
    .from('driver_locations')
    .select('lat, lng, recorded_at')
    .eq('driver_id', driverId)
    .maybeSingle();
  if (error) {
    throw new Error(error.message);
  }
  const row = data as { lat: number; lng: number; recorded_at: string } | null;
  return row ? { lat: row.lat, lng: row.lng, recordedAt: row.recorded_at } : null;
}

// "Sam T.", or null when the order has no driver yet. Customers cannot read profiles, so the server answers.
export async function getDriverName(orderId: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('order_driver_name', { p_order: orderId });
  if (error) {
    throw new Error(error.message);
  }
  return (data as string | null) ?? null;
}

// The customer's own saved position: the same place the driver's map pins for the drop-off
export async function getDropoff(): Promise<GeoPoint | null> {
  const { data, error } = await supabase.from('profiles').select('lat, lng').maybeSingle();
  if (error) {
    throw new Error(error.message);
  }
  const row = data as { lat: number | null; lng: number | null } | null;
  return row && row.lat !== null && row.lng !== null ? { lat: row.lat, lng: row.lng } : null;
}
