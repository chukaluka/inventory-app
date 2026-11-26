import { useCallback, useEffect, useMemo, useState } from 'react';
import { router } from 'expo-router';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  Archive,
  Check,
  Package,
  Plus,
  Search,
  Shapes,
  X,
} from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { useBusiness } from '@/lib/business-context';

type Product = {
  id: string;
  name: string;
  sku: string | null;
  category_id: string | null;
  selling_price: number;
  low_stock_threshold: number;
  is_active: boolean;
  quantity: number;
  variant_count: number;
};

type Category = { id: string; name: string };

export default function InventoryScreen() {
  const { activeBusiness, role, loading: businessLoading } = useBusiness();
  const canManage = role === 'owner' || role === 'manager';

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [description, setDescription] = useState('');
  const [categoryName, setCategoryName] = useState('');
  const [price, setPrice] = useState('');
  const [threshold, setThreshold] = useState('5');
  const [variantNames, setVariantNames] = useState('');

  const currency = activeBusiness?.base_currency ?? 'NGN';

  const formatPrice = useCallback((value: number) => {
    try {
      return new Intl.NumberFormat('en-NG', {
        style: 'currency',
        currency,
        maximumFractionDigits: 2,
      }).format(value);
    } catch {
      return `${currency} ${value.toLocaleString()}`;
    }
  }, [currency]);

  const loadProducts = useCallback(async () => {
    if (!activeBusiness?.id) {
      setProducts([]);
      setCategories([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      const businessId = activeBusiness.id;
      const [productResult, categoryResult, itemResult, balanceResult, variantResult] =
        await Promise.all([
          supabase
            .from('products')
            .select('id, name, sku, category_id, selling_price, low_stock_threshold, is_active')
            .eq('business_id', businessId)
            .order('created_at', { ascending: false }),
          supabase
            .from('categories')
            .select('id, name')
            .eq('business_id', businessId)
            .order('name', { ascending: true }),
          supabase
            .from('inventory_items')
            .select('id, product_id')
            .eq('business_id', businessId),
          supabase
            .from('stock_balances')
            .select('inventory_item_id, quantity')
            .eq('business_id', businessId),
          supabase
            .from('product_variants')
            .select('id, product_id')
            .eq('business_id', businessId),
        ]);

      if (productResult.error) throw productResult.error;
      if (categoryResult.error) throw categoryResult.error;
      if (itemResult.error) throw itemResult.error;
      if (balanceResult.error) throw balanceResult.error;
      if (variantResult.error) throw variantResult.error;

      const quantityByItem = new Map<string, number>();
      (balanceResult.data ?? []).forEach((balance) => {
        quantityByItem.set(
          balance.inventory_item_id,
          Number(balance.quantity ?? 0),
        );
      });

      const quantityByProduct = new Map<string, number>();
      (itemResult.data ?? []).forEach((item) => {
        const current = quantityByProduct.get(item.product_id) ?? 0;
        quantityByProduct.set(
          item.product_id,
          current + (quantityByItem.get(item.id) ?? 0),
        );
      });

      const variantsByProduct = new Map<string, number>();
      (variantResult.data ?? []).forEach((variant) => {
        variantsByProduct.set(
          variant.product_id,
          (variantsByProduct.get(variant.product_id) ?? 0) + 1,
        );
      });

      setCategories((categoryResult.data ?? []) as Category[]);
      setProducts(
        (productResult.data ?? []).map((product) => ({
          ...product,
          selling_price: Number(product.selling_price ?? 0),
          low_stock_threshold: Number(product.low_stock_threshold ?? 0),
          quantity: quantityByProduct.get(product.id) ?? 0,
          variant_count: variantsByProduct.get(product.id) ?? 0,
        })) as Product[],
      );
    } catch (error) {
      console.error('Inventory loading error:', error);
      Alert.alert(
        'Unable to load inventory',
        error instanceof Error ? error.message : 'Please try again.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeBusiness?.id]);

  useEffect(() => {
    if (!businessLoading) {
      setLoading(true);
      loadProducts();
    }
  }, [businessLoading, loadProducts]);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return products;

    return products.filter((product) => {
      const category = categories.find((item) => item.id === product.category_id);
      return (
        product.name.toLowerCase().includes(query) ||
        (product.sku ?? '').toLowerCase().includes(query) ||
        (category?.name ?? '').toLowerCase().includes(query)
      );
    });
  }, [categories, products, search]);

  const totalUnits = products.reduce((sum, product) => sum + product.quantity, 0);
  const lowStockCount = products.filter(
    (product) => product.is_active && product.low_stock_threshold > 0 &&
      product.quantity <= product.low_stock_threshold,
  ).length;

  function resetForm() {
    setName('');
    setSku('');
    setBarcode('');
    setDescription('');
    setCategoryName('');
    setPrice('');
    setThreshold('5');
    setVariantNames('');
  }

  async function resolveCategoryId(businessId: string) {
    const label = categoryName.trim();
    if (!label) return null;

    const { data: existing, error: lookupError } = await supabase
      .from('categories')
      .select('id')
      .eq('business_id', businessId)
      .ilike('name', label)
      .maybeSingle();

    if (lookupError) throw lookupError;
    if (existing) return existing.id as string;

    const { data, error } = await supabase
      .from('categories')
      .insert({ business_id: businessId, name: label })
      .select('id')
      .single();

    if (error) throw error;
    return data.id as string;
  }

  async function handleAddProduct() {
    if (!activeBusiness) return;
    if (!canManage) {
      Alert.alert('Permission required', 'Only owners and managers can add products.');
      return;
    }

    const productName = name.trim();
    const sellingPrice = Number(price);
    const lowStockThreshold = Number(threshold);
    const variants = variantNames
      .split('\n')
      .map((item) => item.trim())
      .filter(Boolean);

    if (!productName) {
      Alert.alert('Product name required', 'Enter a product name.');
      return;
    }
    if (!price.trim() || !Number.isFinite(sellingPrice) || sellingPrice < 0) {
      Alert.alert('Invalid selling price', 'Enter a valid price of zero or more.');
      return;
    }
    if (!Number.isFinite(lowStockThreshold) || lowStockThreshold < 0) {
      Alert.alert('Invalid threshold', 'Enter a valid threshold of zero or more.');
      return;
    }
    if (new Set(variants.map((item) => item.toLowerCase())).size !== variants.length) {
      Alert.alert('Duplicate variants', 'Each variant must have a unique name.');
      return;
    }

    setSaving(true);
    try {
      const categoryId = await resolveCategoryId(activeBusiness.id);
      const { error } = await supabase.rpc('create_inventory_product', {
        p_business_id: activeBusiness.id,
        p_name: productName,
        p_description: description.trim() || null,
        p_sku: sku.trim() || null,
        p_barcode: barcode.trim() || null,
        p_category_id: categoryId,
        p_selling_price: sellingPrice,
        p_low_stock_threshold: lowStockThreshold,
        p_variant_names: variants,
      });

      if (error) throw error;

      resetForm();
      setModalVisible(false);
      await loadProducts();
      Alert.alert('Product added', 'Your product and its inventory item(s) have been created.');
    } catch (error) {
      Alert.alert(
        'Could not add product',
        error instanceof Error ? error.message : 'Please try again.',
      );
    } finally {
      setSaving(false);
    }
  }

  if (businessLoading || loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.loadingText}>Loading inventory...</Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.heading}>Inventory</Text>
          <Text style={styles.subtitle}>Products, variants and stock levels</Text>
        </View>
        {canManage && (
          <Pressable style={styles.addButton} onPress={() => setModalVisible(true)}>
            <Plus color="#FFFFFF" size={20} />
            <Text style={styles.addButtonText}>Add product</Text>
          </Pressable>
        )}
      </View>

      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <View style={styles.summaryIcon}><Package color="#2563EB" size={21} /></View>
          <Text style={styles.summaryValue}>{products.length}</Text>
          <Text style={styles.summaryLabel}>Products</Text>
        </View>
        <View style={styles.summaryCard}>
          <View style={styles.summaryIcon}><Shapes color="#2563EB" size={21} /></View>
          <Text style={styles.summaryValue}>{totalUnits.toLocaleString()}</Text>
          <Text style={styles.summaryLabel}>Units in stock</Text>
        </View>
        <View style={styles.summaryCard}>
          <View style={styles.warningIcon}><Archive color="#C2410C" size={21} /></View>
          <Text style={styles.summaryValue}>{lowStockCount}</Text>
          <Text style={styles.summaryLabel}>Low stock</Text>
        </View>
      </View>

      <View style={styles.searchBox}>
        <Search color="#94A3B8" size={19} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search name, SKU or category..."
          placeholderTextColor="#94A3B8"
          value={search}
          onChangeText={setSearch}
        />
        {!!search && <Pressable onPress={() => setSearch('')}><X color="#64748B" size={18} /></Pressable>}
      </View>

      <View style={styles.listHeader}>
        <Text style={styles.sectionTitle}>All products</Text>
        <Text style={styles.count}>{filteredProducts.length} shown</Text>
      </View>

      <FlatList
        data={filteredProducts}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); loadProducts(); }}
          />
        }
        renderItem={({ item }) => {
          const category = categories.find((entry) => entry.id === item.category_id);
          const isLow = item.is_active && item.low_stock_threshold > 0 &&
            item.quantity <= item.low_stock_threshold;
          return (
            <Pressable style={styles.productCard} onPress={() => router.push(`/product/${item.id}`)}>
              <View style={styles.productIcon}><Package color="#475569" size={22} /></View>
              <View style={styles.productInfo}>
                <Text style={styles.productName}>{item.name}</Text>
                <Text style={styles.productMeta}>
                  {item.sku ? `SKU: ${item.sku}` : 'No SKU'}
                  {category ? ` · ${category.name}` : ''}
                </Text>
                <Text style={styles.productPrice}>{formatPrice(item.selling_price)}</Text>
                <Text style={styles.stockText}>
                  {item.quantity.toLocaleString()} in stock
                  {item.variant_count ? ` · ${item.variant_count} variants` : ''}
                </Text>
              </View>
              <View style={styles.badges}>
                <View style={[styles.status, item.is_active ? styles.activeStatus : styles.inactiveStatus]}>
                  <Text style={[styles.statusText, !item.is_active && styles.inactiveText]}>
                    {item.is_active ? 'Active' : 'Inactive'}
                  </Text>
                </View>
                {isLow && <View style={styles.lowBadge}><Text style={styles.lowText}>LOW STOCK</Text></View>}
              </View>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Archive color="#94A3B8" size={40} />
            <Text style={styles.emptyTitle}>{search ? 'No matching products' : 'No products yet'}</Text>
            <Text style={styles.subtitle}>
              {search ? 'Try a different search.' : 'Add your first product to start building your inventory.'}
            </Text>
            {!search && canManage && (
              <Pressable style={styles.emptyButton} onPress={() => setModalVisible(true)}>
                <Text style={styles.emptyButtonText}>Add your first product</Text>
              </Pressable>
            )}
          </View>
        }
      />

      <Modal visible={modalVisible} animationType="slide" transparent onRequestClose={() => setModalVisible(false)}>
        <KeyboardAvoidingView style={styles.modalBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.modal}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Add product</Text>
                <Text style={styles.modalSubtitle}>Create a product and its stock-tracking item(s).</Text>
              </View>
              <Pressable onPress={() => setModalVisible(false)}><X color="#64748B" size={22} /></Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <Text style={styles.label}>Product name *</Text>
              <TextInput style={styles.input} placeholder="e.g. Bottled Water" value={name} onChangeText={setName} />

              <Text style={styles.label}>Category (optional)</Text>
              <TextInput style={styles.input} placeholder="e.g. Beverages" value={categoryName} onChangeText={setCategoryName} />
              <Text style={styles.helperText}>An existing category with this name will be reused; otherwise it will be created.</Text>

              <Text style={styles.label}>SKU (optional)</Text>
              <TextInput style={styles.input} placeholder="e.g. WAT-001" value={sku} onChangeText={setSku} autoCapitalize="characters" />

              <Text style={styles.label}>Barcode (optional)</Text>
              <TextInput style={styles.input} placeholder="Barcode" value={barcode} onChangeText={setBarcode} keyboardType="numeric" />

              <Text style={styles.label}>Description (optional)</Text>
              <TextInput style={[styles.input, styles.multilineInput]} placeholder="Product details" value={description} onChangeText={setDescription} multiline textAlignVertical="top" />

              <Text style={styles.label}>Selling price *</Text>
              <TextInput style={styles.input} placeholder="0.00" keyboardType="decimal-pad" value={price} onChangeText={setPrice} />

              <Text style={styles.label}>Low stock alert threshold</Text>
              <TextInput style={styles.input} placeholder="5" keyboardType="decimal-pad" value={threshold} onChangeText={setThreshold} />

              <Text style={styles.label}>Variants (optional)</Text>
              <TextInput
                style={[styles.input, styles.variantsInput]}
                placeholder={'Enter one variant per line\nSmall\nMedium\nLarge'}
                value={variantNames}
                onChangeText={setVariantNames}
                multiline
                textAlignVertical="top"
              />
              <Text style={styles.helperText}>Each variant gets its own stock-tracking item and uses the selling price above.</Text>

              <Pressable style={[styles.saveButton, saving && styles.disabledButton]} onPress={handleAddProduct} disabled={saving}>
                {saving ? <ActivityIndicator color="#FFFFFF" /> : <><Check color="#FFFFFF" size={18} /><Text style={styles.saveButtonText}>Save product</Text></>}
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC', paddingTop: 58 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F8FAFC' },
  loadingText: { color: '#64748B', fontSize: 13, marginTop: 10 },
  header: { paddingHorizontal: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerText: { flex: 1, paddingRight: 10 },
  heading: { fontSize: 27, fontWeight: '800', color: '#0F172A' },
  subtitle: { color: '#64748B', fontSize: 12, marginTop: 4 },
  addButton: { backgroundColor: '#2563EB', paddingHorizontal: 12, paddingVertical: 11, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 6 },
  addButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 12 },
  summaryRow: { flexDirection: 'row', gap: 9, marginHorizontal: 20, marginTop: 20, marginBottom: 16 },
  summaryCard: { flex: 1, minWidth: 0, backgroundColor: '#FFFFFF', borderRadius: 15, borderWidth: 1, borderColor: '#E2E8F0', padding: 12 },
  summaryIcon: { width: 36, height: 36, borderRadius: 11, backgroundColor: '#EFF6FF', alignItems: 'center', justifyContent: 'center', marginBottom: 9 },
  warningIcon: { width: 36, height: 36, borderRadius: 11, backgroundColor: '#FFF7ED', alignItems: 'center', justifyContent: 'center', marginBottom: 9 },
  summaryValue: { color: '#0F172A', fontSize: 19, fontWeight: '800' },
  summaryLabel: { color: '#64748B', fontSize: 10, marginTop: 3 },
  searchBox: { marginHorizontal: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 13, paddingHorizontal: 13, height: 49, flexDirection: 'row', alignItems: 'center', gap: 10 },
  searchInput: { flex: 1, color: '#0F172A', fontSize: 14 },
  listHeader: { paddingHorizontal: 20, marginTop: 23, marginBottom: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { color: '#0F172A', fontWeight: '800', fontSize: 17 },
  count: { color: '#64748B', fontSize: 12 },
  list: { paddingHorizontal: 20, paddingBottom: 35, flexGrow: 1 },
  productCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 15, padding: 14, marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 11 },
  productIcon: { width: 44, height: 44, borderRadius: 13, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  productInfo: { flex: 1 },
  productName: { color: '#0F172A', fontSize: 14, fontWeight: '700' },
  productMeta: { color: '#94A3B8', fontSize: 11, marginTop: 4 },
  productPrice: { color: '#2563EB', fontSize: 13, fontWeight: '700', marginTop: 7 },
  stockText: { color: '#64748B', fontSize: 11, marginTop: 4 },
  badges: { alignItems: 'flex-end', gap: 6 },
  status: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: 7 },
  activeStatus: { backgroundColor: '#ECFDF3' },
  inactiveStatus: { backgroundColor: '#F1F5F9' },
  statusText: { color: '#027A48', fontSize: 9, fontWeight: '700' },
  inactiveText: { color: '#64748B' },
  lowBadge: { backgroundColor: '#FFF7ED', paddingHorizontal: 7, paddingVertical: 5, borderRadius: 7 },
  lowText: { color: '#C2410C', fontSize: 8, fontWeight: '800' },
  empty: { alignItems: 'center', paddingVertical: 45, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#334155', marginTop: 14, marginBottom: 5 },
  emptyButton: { marginTop: 18, backgroundColor: '#2563EB', borderRadius: 12, paddingHorizontal: 18, paddingVertical: 12 },
  emptyButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(15, 23, 42, 0.5)' },
  modal: { maxHeight: '92%', backgroundColor: '#FFFFFF', borderTopLeftRadius: 25, borderTopRightRadius: 25, paddingHorizontal: 22, paddingTop: 22, paddingBottom: 30 },
  modalHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 19 },
  modalTitle: { color: '#0F172A', fontSize: 20, fontWeight: '800' },
  modalSubtitle: { color: '#64748B', fontSize: 12, marginTop: 5 },
  label: { color: '#334155', fontSize: 12, fontWeight: '700', marginBottom: 7, marginTop: 12 },
  input: { minHeight: 48, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, paddingHorizontal: 13, color: '#0F172A', fontSize: 14 },
  multilineInput: { height: 78, paddingTop: 12 },
  variantsInput: { height: 100, paddingTop: 12 },
  helperText: { color: '#94A3B8', fontSize: 11, lineHeight: 16, marginTop: 6 },
  saveButton: { minHeight: 52, backgroundColor: '#2563EB', borderRadius: 13, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, marginTop: 22, marginBottom: 12 },
  saveButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  disabledButton: { opacity: 0.6 },
});
