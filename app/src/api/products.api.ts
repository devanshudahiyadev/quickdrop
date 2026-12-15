// Products the customer can order (RLS only returns active ones to a fully signed in user)
import { supabase } from '@/lib/supabase';
import type { Product } from '@/types/models';

interface ProductRecord {
  id: string;
  name: string;
  unit: string;
  price_cents: number;
}

export async function getProducts(): Promise<Product[]> {
  const { data, error } = await supabase
    .from('products')
    .select('id,name,unit,price_cents')
    .eq('active', true)
    .order('name');
  if (error) {
    throw new Error(error.message);
  }
  return ((data ?? []) as ProductRecord[]).map(row => ({
    id: row.id,
    name: row.name,
    unit: row.unit,
    priceCents: row.price_cents,
  }));
}
