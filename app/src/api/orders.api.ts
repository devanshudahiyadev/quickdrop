// Orders (RLS lets a customer read only their own)
import { supabase } from '@/lib/supabase';

export type ServerOrderStatus = 'pending_payment' | 'paid' | 'payment_failed' | 'cancelled';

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
