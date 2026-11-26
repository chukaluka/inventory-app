import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Archive, ArrowLeft, Check, Package, Plus, Pencil, X } from 'lucide-react-native';
import Screen from '@/components/screen';
import { supabase } from '@/lib/supabase';
import { useBusiness } from '@/lib/business-context';

type Product = {
  id: string; name: string; description: string | null; sku: string | null;
  barcode: string | null; category_id: string | null; selling_price: number;
  low_stock_threshold: number; is_active: boolean;
};
type Category = { id: string; name: string };
type Variant = { id: string; name: string; selling_price: number };

export default function ProductDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { activeBusiness, role } = useBusiness();
  const canManage = role === 'owner' || role === 'manager';
  const [product, setProduct] = useState<Product | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [quantity, setQuantity] = useState(0);
  const [firstInventoryItemId, setFirstInventoryItemId] = useState<string | null>(null);
  const [variantCount, setVariantCount] = useState(0);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [variantName, setVariantName] = useState('');
  const [variantPrice, setVariantPrice] = useState('');
  const [editingVariantId, setEditingVariantId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [categoryName, setCategoryName] = useState('');
  const [price, setPrice] = useState('');
  const [threshold, setThreshold] = useState('5');

  const load = useCallback(async () => {
    if (!activeBusiness?.id || !id) return;
    setLoading(true);
    try {
      const [productResult, categoriesResult, itemsResult, variantsResult] = await Promise.all([
        supabase.from('products').select('id,name,description,sku,barcode,category_id,selling_price,low_stock_threshold,is_active').eq('id', id).eq('business_id', activeBusiness.id).single(),
        supabase.from('categories').select('id,name').eq('business_id', activeBusiness.id).order('name'),
        supabase.from('inventory_items').select('id').eq('product_id', id).eq('business_id', activeBusiness.id),
        supabase.from('product_variants').select('id,name,selling_price').eq('product_id', id).eq('business_id', activeBusiness.id).order('name'),
      ]);
      if (productResult.error) throw productResult.error;
      if (categoriesResult.error) throw categoriesResult.error;
      if (itemsResult.error) throw itemsResult.error;
      if (variantsResult.error) throw variantsResult.error;
      const current = productResult.data as Product;
      setProduct(current);
      setCategories((categoriesResult.data ?? []) as Category[]);
      setName(current.name);
      setDescription(current.description ?? '');
      setSku(current.sku ?? '');
      setBarcode(current.barcode ?? '');
      setCategoryName((categoriesResult.data ?? []).find((c) => c.id === current.category_id)?.name ?? '');
      setPrice(String(current.selling_price ?? 0));
      setThreshold(String(current.low_stock_threshold ?? 0));
      setVariantCount(variantsResult.data?.length ?? 0);
      setVariants((variantsResult.data ?? []).map((row: any) => ({ ...row, selling_price: Number(row.selling_price ?? 0) }))); 
      const itemIds = (itemsResult.data ?? []).map((item) => item.id);
      setFirstInventoryItemId(itemIds[0] ?? null);
      if (!itemIds.length) setQuantity(0);
      else {
        const { data, error } = await supabase.from('stock_balances').select('quantity').in('inventory_item_id', itemIds).eq('business_id', activeBusiness.id);
        if (error) throw error;
        setQuantity((data ?? []).reduce((sum, row) => sum + Number(row.quantity ?? 0), 0));
      }
    } catch (error) {
      Alert.alert('Unable to load product', error instanceof Error ? error.message : 'Please try again.');
    } finally { setLoading(false); }
  }, [activeBusiness?.id, id]);

  useEffect(() => { load(); }, [load]);

  const save = async () => {
    if (!activeBusiness || !product || !canManage) return;
    const cleanName = name.trim();
    const parsedPrice = Number(price);
    const parsedThreshold = Number(threshold);
    if (!cleanName) return Alert.alert('Name required', 'Enter a product name.');
    if (!price.trim() || !Number.isFinite(parsedPrice) || parsedPrice < 0) return Alert.alert('Invalid price', 'Enter a valid selling price.');
    if (!Number.isFinite(parsedThreshold) || parsedThreshold < 0) return Alert.alert('Invalid threshold', 'Enter a valid low-stock threshold.');
    setSaving(true);
    try {
      let categoryId: string | null = null;
      const cleanCategory = categoryName.trim();
      if (cleanCategory) {
        const existing = categories.find((category) => category.name.toLowerCase() === cleanCategory.toLowerCase());
        if (existing) categoryId = existing.id;
        else {
          const { data, error } = await supabase.from('categories').insert({ business_id: activeBusiness.id, name: cleanCategory }).select('id').single();
          if (error) throw error;
          categoryId = data.id;
        }
      }
      const { error } = await supabase.from('products').update({
        name: cleanName, description: description.trim() || null, sku: sku.trim() || null,
        barcode: barcode.trim() || null, category_id: categoryId,
        selling_price: parsedPrice, low_stock_threshold: parsedThreshold,
        updated_at: new Date().toISOString(),
      }).eq('id', product.id).eq('business_id', activeBusiness.id);
      if (error) throw error;
      Alert.alert('Saved', 'Product details have been updated.');
      await load();
    } catch (error) {
      Alert.alert('Could not save product', error instanceof Error ? error.message : 'Please try again.');
    } finally { setSaving(false); }
  };

  const saveVariant = async () => {
    if (!activeBusiness || !product || !canManage) return;
    const cleanName = variantName.trim();
    const parsedPrice = Number(variantPrice);
    if (!cleanName) return Alert.alert('Variant name required', 'Enter a variant name.');
    if (!variantPrice.trim() || !Number.isFinite(parsedPrice) || parsedPrice < 0) return Alert.alert('Invalid price', 'Enter a valid variant selling price.');
    if (variants.some((item) => item.name.toLowerCase() === cleanName.toLowerCase() && item.id !== editingVariantId)) return Alert.alert('Duplicate variant', 'This product already has a variant with that name.');
    setSaving(true);
    try {
      const { error } = editingVariantId
        ? await supabase.rpc('update_product_variant', { p_business_id: activeBusiness.id, p_variant_id: editingVariantId, p_name: cleanName, p_selling_price: parsedPrice })
        : await supabase.rpc('create_product_variant', { p_business_id: activeBusiness.id, p_product_id: product.id, p_name: cleanName, p_selling_price: parsedPrice });
      if (error) throw error;
      setVariantName(''); setVariantPrice(''); setEditingVariantId(null);
      await load();
    } catch (error) {
      Alert.alert('Unable to save variant', error instanceof Error ? error.message : 'Run migration 006 and try again.');
    } finally { setSaving(false); }
  };

  const editVariant = (variant: Variant) => {
    setEditingVariantId(variant.id); setVariantName(variant.name); setVariantPrice(String(variant.selling_price));
  };

  const toggleArchive = () => {
    if (!product || !activeBusiness) return;
    const nextActive = !product.is_active;
    Alert.alert(nextActive ? 'Reactivate product?' : 'Archive product?', nextActive ? 'This product will appear in active inventory again.' : 'This hides the product from active inventory. Its historical records remain.', [
      { text: 'Cancel', style: 'cancel' },
      { text: nextActive ? 'Reactivate' : 'Archive', style: nextActive ? 'default' : 'destructive', onPress: async () => {
        setSaving(true);
        const { error } = await supabase.from('products').update({ is_active: nextActive, updated_at: new Date().toISOString() }).eq('id', product.id).eq('business_id', activeBusiness.id);
        setSaving(false);
        if (error) Alert.alert('Unable to update product', error.message);
        else { await load(); Alert.alert('Updated', nextActive ? 'Product reactivated.' : 'Product archived.'); }
      } },
    ]);
  };

  if (loading) return <Screen centered><ActivityIndicator size="large" color="#2563EB" /><Text style={styles.muted}>Loading product...</Text></Screen>;
  if (!product) return <Screen centered><Text style={styles.title}>Product not found</Text><Pressable onPress={() => router.back()}><Text style={styles.link}>Go back</Text></Pressable></Screen>;

  return <Screen>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable style={styles.back} onPress={() => router.back()}><ArrowLeft size={21} color="#172033" /></Pressable>
          <View style={{ flex: 1 }}><Text style={styles.title}>Product details</Text><Text style={styles.muted}>View and manage this inventory item</Text></View>
        </View>
        <View style={styles.stockCard}>
          <View style={styles.productIcon}><Package size={24} color="#2563EB" /></View>
          <View style={{ flex: 1 }}><Text style={styles.stockLabel}>TOTAL STOCK</Text><Text style={styles.stockValue}>{quantity.toLocaleString()}</Text><Text style={styles.muted}>{variantCount ? `${variantCount} variants` : 'Single product'}</Text></View>
          <View style={[styles.status, product.is_active ? styles.active : styles.inactive]}><Text style={[styles.statusText, !product.is_active && { color: '#64748B' }]}>{product.is_active ? 'Active' : 'Archived'}</Text></View>
        </View>
        <View style={styles.variantHeader}><Text style={styles.sectionTitle}>Variants ({variants.length})</Text></View>
        {variants.map((variant) => <View key={variant.id} style={styles.variantCard}>
          <View style={{ flex: 1 }}><Text style={styles.variantName}>{variant.name}</Text><Text style={styles.muted}>{variant.selling_price.toLocaleString()} {activeBusiness?.base_currency ?? ''}</Text></View>
          {canManage && <Pressable style={styles.variantEdit} onPress={() => editVariant(variant)}><Pencil size={16} color="#475569" /></Pressable>}
        </View>)}
        {canManage && <View style={styles.variantForm}>
          <Text style={styles.label}>{editingVariantId ? 'Edit variant' : 'Add variant'}</Text>
          <TextInput style={styles.input} value={variantName} onChangeText={setVariantName} placeholder="Variant name (e.g. Small, Red, 500ml)" />
          <TextInput style={[styles.input, { marginTop: 8 }]} value={variantPrice} onChangeText={setVariantPrice} keyboardType="decimal-pad" placeholder="Selling price" />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 9 }}>
            {editingVariantId && <Pressable style={styles.variantCancel} onPress={() => { setEditingVariantId(null); setVariantName(''); setVariantPrice(''); }}><X size={17} color="#475569" /></Pressable>}
            <Pressable style={[styles.variantSave, saving && { opacity: 0.6 }]} onPress={saveVariant} disabled={saving}>{saving ? <ActivityIndicator color="#FFF" /> : <>{editingVariantId ? <Check size={16} color="#FFF" /> : <Plus size={16} color="#FFF" />}<Text style={styles.primaryText}>{editingVariantId ? 'Update variant' : 'Add variant'}</Text></>}</Pressable>
          </View>
        </View>}
        <Pressable style={styles.stockAdjustButton} onPress={() => router.push({ pathname: '/stock-adjustments', params: { inventoryItemId: firstInventoryItemId ?? '' } })}><Package size={16} color="#1D4ED8" /><Text style={styles.stockAdjustText}>Adjust stock / view movement history</Text></Pressable>
        <Text style={styles.sectionTitle}>Product information</Text>
        <Text style={styles.label}>Product name *</Text><TextInput style={styles.input} value={name} onChangeText={setName} editable={canManage} />
        <Text style={styles.label}>Category</Text><TextInput style={styles.input} value={categoryName} onChangeText={setCategoryName} editable={canManage} placeholder="e.g. Beverages" />
        <Text style={styles.label}>SKU</Text><TextInput style={styles.input} value={sku} onChangeText={setSku} editable={canManage} autoCapitalize="characters" />
        <Text style={styles.label}>Barcode</Text><TextInput style={styles.input} value={barcode} onChangeText={setBarcode} editable={canManage} keyboardType="numeric" />
        <Text style={styles.label}>Description</Text><TextInput style={[styles.input, styles.multiline]} value={description} onChangeText={setDescription} editable={canManage} multiline textAlignVertical="top" />
        <Text style={styles.label}>Selling price *</Text><TextInput style={styles.input} value={price} onChangeText={setPrice} editable={canManage} keyboardType="decimal-pad" />
        <Text style={styles.label}>Low-stock threshold</Text><TextInput style={styles.input} value={threshold} onChangeText={setThreshold} editable={canManage} keyboardType="decimal-pad" />
        {canManage && <>
          <Pressable style={[styles.primaryButton, saving && { opacity: 0.6 }]} onPress={save} disabled={saving}>{saving ? <ActivityIndicator color="#FFF" /> : <><Check size={18} color="#FFF" /><Text style={styles.primaryText}>Save changes</Text></>}</Pressable>
          <Pressable style={styles.archiveButton} onPress={toggleArchive} disabled={saving}><Archive size={17} color={product.is_active ? '#B42318' : '#027A48'} /><Text style={[styles.archiveText, { color: product.is_active ? '#B42318' : '#027A48' }]}>{product.is_active ? 'Archive product' : 'Reactivate product'}</Text></Pressable>
        </>}
      </ScrollView>
    </KeyboardAvoidingView>
  </Screen>;
}

const styles = StyleSheet.create({
  content: { paddingBottom: 36 }, stockAdjustButton: { minHeight: 46, borderRadius: 11, backgroundColor: '#EFF6FF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 22 }, stockAdjustText: { color: '#1D4ED8', fontSize: 12, fontWeight: '800' }, variantHeader: { marginTop: 4 }, variantCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12, padding: 12, marginBottom: 8 }, variantName: { color: '#172033', fontSize: 14, fontWeight: '700' }, variantEdit: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' }, variantForm: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 14, padding: 13, marginBottom: 22 }, variantSave: { flex: 1, minHeight: 43, backgroundColor: '#2563EB', borderRadius: 10, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 7 }, variantCancel: { width: 43, minHeight: 43, backgroundColor: '#E2E8F0', borderRadius: 10, alignItems: 'center', justifyContent: 'center' }, header: { flexDirection: 'row', alignItems: 'center', marginBottom: 22, gap: 12 }, back: { width: 42, height: 42, borderRadius: 13, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' }, title: { color: '#172033', fontSize: 23, fontWeight: '800' }, muted: { color: '#64748B', fontSize: 12, marginTop: 4 }, stockCard: { backgroundColor: '#EFF6FF', borderRadius: 17, padding: 17, flexDirection: 'row', alignItems: 'center', gap: 13, marginBottom: 25 }, productIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }, stockLabel: { color: '#64748B', fontSize: 10, fontWeight: '800', letterSpacing: 1 }, stockValue: { color: '#172033', fontSize: 25, fontWeight: '800', marginTop: 2 }, status: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: 8 }, active: { backgroundColor: '#DCFCE7' }, inactive: { backgroundColor: '#E2E8F0' }, statusText: { color: '#15803D', fontSize: 10, fontWeight: '800' }, sectionTitle: { color: '#172033', fontSize: 16, fontWeight: '800', marginBottom: 8 }, label: { color: '#344054', fontSize: 12, fontWeight: '700', marginTop: 14, marginBottom: 7 }, input: { minHeight: 48, borderWidth: 1, borderColor: '#D0D5DD', borderRadius: 12, paddingHorizontal: 13, color: '#172033', fontSize: 14, backgroundColor: '#FFFFFF' }, multiline: { minHeight: 88, paddingTop: 12 }, primaryButton: { minHeight: 52, backgroundColor: '#2563EB', borderRadius: 13, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, marginTop: 24 }, primaryText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' }, archiveButton: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 8 }, archiveText: { fontSize: 13, fontWeight: '700' }, link: { color: '#2563EB', marginTop: 12, fontWeight: '700' },
});
