import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { ArrowLeft, Check, Folder, Pencil, Plus, Trash2, X } from 'lucide-react-native';
import Screen from '@/components/screen';
import { supabase } from '@/lib/supabase';
import { useBusiness } from '@/lib/business-context';

type Category = { id: string; name: string; created_at?: string };

export default function CategoriesScreen() {
  const { activeBusiness, role } = useBusiness();
  const canManage = role === 'owner' || role === 'manager';
  const [categories, setCategories] = useState<Category[]>([]);
  const [productCounts, setProductCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!activeBusiness?.id) { setCategories([]); setLoading(false); return; }
    setLoading(true);
    try {
      const [categoryResult, productResult] = await Promise.all([
        supabase.from('categories').select('id,name,created_at').eq('business_id', activeBusiness.id).order('name'),
        supabase.from('products').select('category_id').eq('business_id', activeBusiness.id),
      ]);
      if (categoryResult.error) throw categoryResult.error;
      if (productResult.error) throw productResult.error;
      const counts: Record<string, number> = {};
      (productResult.data ?? []).forEach((product) => {
        if (product.category_id) counts[product.category_id] = (counts[product.category_id] ?? 0) + 1;
      });
      setCategories((categoryResult.data ?? []) as Category[]);
      setProductCounts(counts);
    } catch (error) {
      Alert.alert('Unable to load categories', error instanceof Error ? error.message : 'Please try again.');
    } finally { setLoading(false); }
  }, [activeBusiness?.id]);

  useEffect(() => { load(); }, [load]);

  const save = async () => {
    if (!activeBusiness || !canManage) return;
    const cleanName = name.trim();
    if (!cleanName) return Alert.alert('Category name required', 'Enter a category name.');
    if (categories.some((category) => category.name.toLowerCase() === cleanName.toLowerCase() && category.id !== editingId)) {
      return Alert.alert('Category exists', 'A category with this name already exists.');
    }
    setSaving(true);
    try {
      const query = editingId
        ? supabase.from('categories').update({ name: cleanName }).eq('id', editingId).eq('business_id', activeBusiness.id)
        : supabase.from('categories').insert({ name: cleanName, business_id: activeBusiness.id });
      const { error } = await query;
      if (error) throw error;
      setName(''); setEditingId(null);
      await load();
    } catch (error) {
      Alert.alert('Could not save category', error instanceof Error ? error.message : 'Please try again.');
    } finally { setSaving(false); }
  };

  const remove = (category: Category) => {
    if (!activeBusiness || !canManage) return;
    const count = productCounts[category.id] ?? 0;
    if (count > 0) {
      Alert.alert('Category is in use', `${count} product(s) use this category. Reassign those products before deleting it.`);
      return;
    }
    Alert.alert('Delete category?', `Delete “${category.name}”?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        const { error } = await supabase.from('categories').delete().eq('id', category.id).eq('business_id', activeBusiness.id);
        if (error) Alert.alert('Unable to delete category', error.message);
        else await load();
      } },
    ]);
  };

  if (loading) return <Screen centered><ActivityIndicator size="large" color="#2563EB" /><Text style={styles.muted}>Loading categories...</Text></Screen>;
  return <Screen>
    <View style={styles.header}>
      <Pressable style={styles.back} onPress={() => router.back()}><ArrowLeft size={21} color="#172033" /></Pressable>
      <View style={{ flex: 1 }}><Text style={styles.title}>Categories</Text><Text style={styles.muted}>Organise products into groups</Text></View>
    </View>
    {canManage && <View style={styles.form}>
      <Text style={styles.label}>{editingId ? 'Rename category' : 'New category'}</Text>
      <View style={styles.formRow}>
        <TextInput style={styles.input} placeholder="e.g. Beverages" value={name} onChangeText={setName} onSubmitEditing={save} returnKeyType="done" />
        {editingId ? <Pressable style={styles.cancelButton} onPress={() => { setEditingId(null); setName(''); }}><X size={19} color="#475569" /></Pressable> : null}
        <Pressable style={[styles.addButton, saving && { opacity: 0.6 }]} onPress={save} disabled={saving}>{saving ? <ActivityIndicator color="#FFF" /> : editingId ? <Check size={19} color="#FFF" /> : <Plus size={19} color="#FFF" />}</Pressable>
      </View>
    </View>}
    <Text style={styles.sectionTitle}>ALL CATEGORIES · {categories.length}</Text>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 35 }}>
      {categories.map((category) => <View key={category.id} style={styles.card}>
        <View style={styles.icon}><Folder size={20} color="#2563EB" /></View>
        <View style={{ flex: 1 }}><Text style={styles.categoryName}>{category.name}</Text><Text style={styles.muted}>{productCounts[category.id] ?? 0} products</Text></View>
        {canManage && <>
          <Pressable style={styles.iconButton} onPress={() => { setEditingId(category.id); setName(category.name); }}><Pencil size={17} color="#475569" /></Pressable>
          <Pressable style={styles.iconButton} onPress={() => remove(category)}><Trash2 size={17} color="#B42318" /></Pressable>
        </>}
      </View>)}
      {!categories.length && <View style={styles.empty}><Folder size={35} color="#94A3B8" /><Text style={styles.emptyTitle}>No categories yet</Text><Text style={styles.muted}>Create categories to keep your inventory organised.</Text></View>}
    </ScrollView>
  </Screen>;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 22 }, back: { width: 42, height: 42, borderRadius: 13, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' }, title: { color: '#172033', fontSize: 23, fontWeight: '800' }, muted: { color: '#64748B', fontSize: 12, marginTop: 4 }, form: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 15, borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 25 }, label: { color: '#344054', fontSize: 12, fontWeight: '700', marginBottom: 8 }, formRow: { flexDirection: 'row', gap: 8 }, input: { flex: 1, minHeight: 47, borderWidth: 1, borderColor: '#D0D5DD', borderRadius: 11, paddingHorizontal: 12, color: '#172033' }, addButton: { width: 48, borderRadius: 11, backgroundColor: '#2563EB', alignItems: 'center', justifyContent: 'center' }, cancelButton: { width: 42, borderRadius: 11, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' }, sectionTitle: { color: '#94A3B8', fontSize: 11, fontWeight: '800', letterSpacing: 1, marginBottom: 11 }, card: { flexDirection: 'row', alignItems: 'center', gap: 11, padding: 13, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 9 }, icon: { width: 42, height: 42, borderRadius: 12, backgroundColor: '#EFF6FF', alignItems: 'center', justifyContent: 'center' }, categoryName: { color: '#172033', fontSize: 14, fontWeight: '700' }, iconButton: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#F8FAFC', alignItems: 'center', justifyContent: 'center' }, empty: { alignItems: 'center', paddingVertical: 45 }, emptyTitle: { color: '#334155', fontWeight: '700', fontSize: 15, marginTop: 12 },
});
