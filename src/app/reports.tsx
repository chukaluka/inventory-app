import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { ArrowLeft, BarChart3, CalendarDays, Package, TrendingUp, Wallet } from 'lucide-react-native';
import Screen from '@/components/screen';
import { supabase } from '@/lib/supabase';
import { useBusiness } from '@/lib/business-context';

type SalesSummary = {
  total_revenue: number; transaction_count: number; paid_sales: number;
  unpaid_sales: number; total_discounts: number; cost_of_goods_sold: number; gross_profit: number;
};
type InventorySummary = {
  total_products: number; total_inventory_items: number; total_stock_quantity: number;
  total_inventory_cost_value: number; low_stock_count: number; out_of_stock_count: number;
};
type CreditSummary = { customers_with_debt: number; original_credit: number; amount_paid: number; outstanding_balance: number };
type BestSeller = { inventory_item_id: string; product_name: string; variant_name: string | null; quantity_sold: number; revenue: number };
type LowStock = { inventory_item_id: string; product_name: string; variant_name: string | null; current_quantity: number; low_stock_threshold: number };

function first<T>(value: T[] | T | null): T | null { return Array.isArray(value) ? value[0] ?? null : value; }
function money(value: number | string | null | undefined, currency: string) {
  const amount = Number(value ?? 0);
  try { return new Intl.NumberFormat('en-NG', { style: 'currency', currency, maximumFractionDigits: 2 }).format(amount); }
  catch { return `${currency} ${amount.toLocaleString()}`; }
}

export default function ReportsScreen() {
  const { activeBusiness } = useBusiness();
  const [period, setPeriod] = useState<7 | 30 | 90>(30);
  const [loading, setLoading] = useState(true);
  const [sales, setSales] = useState<SalesSummary | null>(null);
  const [inventory, setInventory] = useState<InventorySummary | null>(null);
  const [credit, setCredit] = useState<CreditSummary | null>(null);
  const [bestSellers, setBestSellers] = useState<BestSeller[]>([]);
  const [lowStock, setLowStock] = useState<LowStock[]>([]);
  const [daily, setDaily] = useState<any[]>([]);
  const [error, setError] = useState('');
  const currency = activeBusiness?.base_currency ?? 'NGN';

  const load = useCallback(async () => {
    if (!activeBusiness?.id) { setLoading(false); return; }
    setLoading(true); setError('');
    const end = new Date();
    const start = new Date(); start.setDate(start.getDate() - (period - 1));
    const startIso = new Date(start.setHours(0, 0, 0, 0)).toISOString();
    const endIso = new Date(end.setHours(23, 59, 59, 999)).toISOString();
    const startDate = startIso.slice(0, 10); const endDate = endIso.slice(0, 10);
    try {
      const [salesResult, dailyResult, inventoryResult, creditResult, bestResult, lowResult] = await Promise.all([
        supabase.rpc('get_sales_summary', { p_business_id: activeBusiness.id, p_start_date: startIso, p_end_date: endIso }),
        supabase.rpc('get_daily_sales_report', { p_business_id: activeBusiness.id, p_start_date: startDate, p_end_date: endDate }),
        supabase.rpc('get_inventory_summary', { p_business_id: activeBusiness.id }),
        supabase.rpc('get_credit_summary', { p_business_id: activeBusiness.id }),
        supabase.rpc('get_best_selling_products', { p_business_id: activeBusiness.id, p_start_date: startIso, p_end_date: endIso, p_limit: 5 }),
        supabase.rpc('get_low_stock_items', { p_business_id: activeBusiness.id }),
      ]);
      for (const result of [salesResult, dailyResult, inventoryResult, creditResult, bestResult, lowResult]) if (result.error) throw result.error;
      setSales(first(salesResult.data as SalesSummary[]));
      setDaily((dailyResult.data ?? []) as any[]);
      setInventory(first(inventoryResult.data as InventorySummary[]));
      setCredit(first(creditResult.data as CreditSummary[]));
      setBestSellers((bestResult.data ?? []) as BestSeller[]);
      setLowStock((lowResult.data ?? []) as LowStock[]);
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load reports.'); }
    finally { setLoading(false); }
  }, [activeBusiness?.id, period]);

  useEffect(() => { load(); }, [load]);
  const maxRevenue = Math.max(1, ...daily.map((row) => Number(row.revenue ?? 0)));

  if (loading) return <Screen centered><ActivityIndicator size="large" color="#2563EB" /><Text style={styles.muted}>Preparing your reports...</Text></Screen>;
  return <Screen>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable style={styles.back} onPress={() => router.back()}><ArrowLeft size={21} color="#172033" /></Pressable>
        <View style={{ flex: 1 }}><Text style={styles.title}>Business reports</Text><Text style={styles.muted}>Performance and stock overview</Text></View>
        <BarChart3 size={22} color="#2563EB" />
      </View>
      <View style={styles.periodRow}>{([7, 30, 90] as const).map((days) => <Pressable key={days} onPress={() => setPeriod(days)} style={[styles.period, period === days && styles.periodActive]}><Text style={[styles.periodText, period === days && styles.periodTextActive]}>{days} days</Text></Pressable>)}</View>
      {error ? <View style={styles.error}><Text style={styles.errorText}>{error}</Text><Pressable onPress={load}><Text style={styles.retry}>Retry</Text></Pressable></View> : <>
        <Text style={styles.section}>SALES PERFORMANCE</Text>
        <View style={styles.grid}>
          <Metric label="Revenue" value={money(sales?.total_revenue, currency)} icon={<TrendingUp size={18} color="#2563EB" />} />
          <Metric label="Gross profit" value={money(sales?.gross_profit, currency)} icon={<Wallet size={18} color="#16A34A" />} />
          <Metric label="Cost of goods" value={money(sales?.cost_of_goods_sold, currency)} />
          <Metric label="Discounts" value={money(sales?.total_discounts, currency)} />
          <Metric label="Paid sales" value={money(sales?.paid_sales, currency)} />
          <Metric label="Unpaid sales" value={money(sales?.unpaid_sales, currency)} />
        </View>
        <View style={styles.statStrip}><Text style={styles.statLabel}>Transactions</Text><Text style={styles.statValue}>{Number(sales?.transaction_count ?? 0).toLocaleString()}</Text></View>
        <Text style={styles.section}>DAILY REVENUE</Text>
        <View style={styles.card}>
          {daily.length ? daily.slice(-10).map((row, index) => <View key={`${row.report_date}-${index}`} style={styles.barRow}>
            <Text style={styles.barDate}>{new Date(`${row.report_date}T00:00:00`).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}</Text>
            <View style={styles.barTrack}><View style={[styles.barFill, { width: `${Math.max(2, Number(row.revenue ?? 0) / maxRevenue * 100)}%` }]} /></View>
            <Text style={styles.barValue}>{money(row.revenue, currency)}</Text>
          </View>) : <Text style={styles.muted}>No sales recorded in this period.</Text>}
        </View>
        <Text style={styles.section}>INVENTORY OVERVIEW</Text>
        <View style={styles.grid}>
          <Metric label="Products" value={Number(inventory?.total_products ?? 0).toLocaleString()} icon={<Package size={18} color="#2563EB" />} />
          <Metric label="Stock units" value={Number(inventory?.total_stock_quantity ?? 0).toLocaleString()} />
          <Metric label="Inventory cost value" value={money(inventory?.total_inventory_cost_value, currency)} />
          <Metric label="Low stock items" value={Number(inventory?.low_stock_count ?? 0).toLocaleString()} />
        </View>
        <Text style={styles.section}>TOP SELLING PRODUCTS</Text>
        <View style={styles.card}>{bestSellers.length ? bestSellers.map((item, index) => <View key={item.inventory_item_id} style={styles.listRow}><View style={styles.rank}><Text style={styles.rankText}>{index + 1}</Text></View><View style={{ flex: 1 }}><Text style={styles.itemTitle}>{item.product_name}{item.variant_name ? ` · ${item.variant_name}` : ''}</Text><Text style={styles.muted}>{Number(item.quantity_sold).toLocaleString()} sold</Text></View><Text style={styles.itemValue}>{money(item.revenue, currency)}</Text></View>) : <Text style={styles.muted}>No sales data yet.</Text>}</View>
        <Text style={styles.section}>LOW STOCK ALERTS</Text>
        <View style={styles.card}>{lowStock.length ? lowStock.slice(0, 8).map((item) => <View key={item.inventory_item_id} style={styles.listRow}><View style={[styles.rank, { backgroundColor: '#FEF3C7' }]}><Package size={15} color="#B45309" /></View><View style={{ flex: 1 }}><Text style={styles.itemTitle}>{item.product_name}{item.variant_name ? ` · ${item.variant_name}` : ''}</Text><Text style={styles.muted}>Threshold: {Number(item.low_stock_threshold).toLocaleString()}</Text></View><Text style={[styles.itemValue, { color: '#B45309' }]}>{Number(item.current_quantity).toLocaleString()} left</Text></View>) : <Text style={styles.muted}>No low-stock items.</Text>}</View>
        <Text style={styles.section}>CUSTOMER CREDIT</Text>
        <View style={styles.card}><View style={styles.creditRow}><Text style={styles.muted}>Customers with debt</Text><Text style={styles.itemValue}>{Number(credit?.customers_with_debt ?? 0).toLocaleString()}</Text></View><View style={styles.creditRow}><Text style={styles.muted}>Original credit</Text><Text style={styles.itemValue}>{money(credit?.original_credit, currency)}</Text></View><View style={styles.creditRow}><Text style={styles.muted}>Amount repaid</Text><Text style={styles.itemValue}>{money(credit?.amount_paid, currency)}</Text></View><View style={[styles.creditRow, styles.creditTotal]}><Text style={styles.totalLabel}>Outstanding balance</Text><Text style={styles.totalValue}>{money(credit?.outstanding_balance, currency)}</Text></View></View>
      </>}
      <Pressable onPress={load} style={styles.refresh}><CalendarDays size={16} color="#2563EB" /><Text style={styles.refreshText}>Refresh report data</Text></Pressable>
    </ScrollView>
  </Screen>;
}

function Metric({ label, value, icon }: { label: string; value: string; icon?: ReactNode }) {
  return <View style={styles.metric}><View style={styles.metricTop}>{icon}<Text style={styles.metricLabel}>{label}</Text></View><Text style={styles.metricValue} numberOfLines={1}>{value}</Text></View>;
}

const styles = StyleSheet.create({
  content: { paddingBottom: 35 }, header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 }, back: { width: 42, height: 42, borderRadius: 13, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' }, title: { color: '#172033', fontSize: 23, fontWeight: '800' }, muted: { color: '#64748B', fontSize: 12, marginTop: 4 }, periodRow: { flexDirection: 'row', gap: 8, marginBottom: 24 }, period: { paddingHorizontal: 17, paddingVertical: 9, borderRadius: 10, backgroundColor: '#F1F5F9' }, periodActive: { backgroundColor: '#DBEAFE' }, periodText: { color: '#475569', fontSize: 12, fontWeight: '700' }, periodTextActive: { color: '#1D4ED8' }, section: { color: '#94A3B8', fontSize: 10, fontWeight: '800', letterSpacing: 1, marginBottom: 10, marginTop: 8 }, grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginBottom: 13 }, metric: { width: '48%', flexGrow: 1, minHeight: 86, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 14, padding: 12, justifyContent: 'space-between' }, metricTop: { flexDirection: 'row', alignItems: 'center', gap: 7 }, metricLabel: { color: '#64748B', fontSize: 11, fontWeight: '600' }, metricValue: { color: '#172033', fontSize: 17, fontWeight: '800', marginTop: 10 }, statStrip: { backgroundColor: '#EFF6FF', padding: 14, borderRadius: 12, flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 }, statLabel: { color: '#475569', fontSize: 12, fontWeight: '600' }, statValue: { color: '#1D4ED8', fontWeight: '800' }, card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 14, padding: 13, marginBottom: 18 }, barRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 6 }, barDate: { width: 43, color: '#64748B', fontSize: 10 }, barTrack: { flex: 1, height: 8, backgroundColor: '#EFF6FF', borderRadius: 8, overflow: 'hidden' }, barFill: { height: 8, backgroundColor: '#3B82F6', borderRadius: 8 }, barValue: { width: 86, textAlign: 'right', color: '#334155', fontSize: 10, fontWeight: '700' }, listRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }, rank: { width: 30, height: 30, borderRadius: 9, backgroundColor: '#EFF6FF', alignItems: 'center', justifyContent: 'center' }, rankText: { color: '#1D4ED8', fontWeight: '800', fontSize: 12 }, itemTitle: { color: '#172033', fontWeight: '700', fontSize: 12 }, itemValue: { color: '#172033', fontWeight: '800', fontSize: 12 }, creditRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 9 }, creditTotal: { borderTopWidth: 1, borderTopColor: '#E2E8F0', marginTop: 5, paddingTop: 14 }, totalLabel: { color: '#172033', fontSize: 12, fontWeight: '800' }, totalValue: { color: '#B42318', fontSize: 15, fontWeight: '800' }, refresh: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14 }, refreshText: { color: '#2563EB', fontWeight: '700', fontSize: 12 }, error: { backgroundColor: '#FEF2F2', borderRadius: 12, padding: 15 }, errorText: { color: '#B42318', fontSize: 13 }, retry: { color: '#2563EB', fontWeight: '800', marginTop: 10 },
});
