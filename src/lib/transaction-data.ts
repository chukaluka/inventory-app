import { supabase } from '@/lib/supabase';
export type InventoryChoice = { id: string; label: string; price: number; quantity: number };
export async function loadInventoryChoices(businessId: string): Promise<InventoryChoice[]> {
  const [items, products, variants, balances] = await Promise.all([
    supabase.from('inventory_items').select('id,product_id,variant_id').eq('business_id', businessId),
    supabase.from('products').select('id,name,selling_price,is_active').eq('business_id', businessId).eq('is_active', true),
    supabase.from('product_variants').select('id,product_id,name,selling_price').eq('business_id', businessId),
    supabase.from('stock_balances').select('inventory_item_id,quantity').eq('business_id', businessId),
  ]);
  for (const r of [items, products, variants, balances]) if (r.error) throw r.error;
  const productMap = new Map((products.data ?? []).map((p: any) => [p.id, p]));
  const variantMap = new Map((variants.data ?? []).map((v: any) => [v.id, v]));
  const qtyMap = new Map((balances.data ?? []).map((b: any) => [b.inventory_item_id, Number(b.quantity ?? 0)]));
  return (items.data ?? []).flatMap((item: any) => {
    const p: any = productMap.get(item.product_id); if (!p) return [];
    const v: any = item.variant_id ? variantMap.get(item.variant_id) : null;
    return [{ id: item.id, label: v ? `${p.name} · ${v.name}` : p.name, price: Number(v?.selling_price ?? p.selling_price ?? 0), quantity: qtyMap.get(item.id) ?? 0 }];
  });
}
