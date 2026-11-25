import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Plus, Search, X, Package, Archive } from "lucide-react-native";
import { supabase } from "@/lib/supabase";
import { useBusiness } from "@/lib/business-context";

type Product = {
  id: string;
  name: string;
  sku: string | null;
  selling_price: number;
  low_stock_threshold: number;
  is_active: boolean;
};

export default function InventoryScreen() {
  const { activeBusiness, loading: businessLoading } = useBusiness();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [modalVisible, setModalVisible] = useState(false);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [price, setPrice] = useState("");
  const [threshold, setThreshold] = useState("5");

  const loadProducts = useCallback(async () => {
    if (!activeBusiness?.id) {
      setProducts([]);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from("products")
        .select("id, name, sku, selling_price, low_stock_threshold, is_active")
        .eq("business_id", activeBusiness.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      setProducts((data ?? []) as Product[]);
    } catch (error) {
      console.error("Inventory loading error:", error);
      Alert.alert(
        "Unable to load inventory",
        error instanceof Error ? error.message : "Please try again.",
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

  async function handleAddProduct() {
    if (!activeBusiness) return;

    if (!name.trim()) {
      Alert.alert("Missing product name", "Enter a product name.");
      return;
    }

    const sellingPrice = Number(price);
    const lowStockThreshold = Number(threshold);

    if (!price.trim() || !Number.isFinite(sellingPrice) || sellingPrice < 0) {
      Alert.alert("Invalid price", "Enter a valid selling price.");
      return;
    }

    if (!Number.isFinite(lowStockThreshold) || lowStockThreshold < 0) {
      Alert.alert("Invalid threshold", "Enter a valid stock threshold.");
      return;
    }

    setSaving(true);

    const { error } = await supabase.from("products").insert({
      business_id: activeBusiness.id,
      name: name.trim(),
      sku: sku.trim() || null,
      selling_price: sellingPrice,
      low_stock_threshold: lowStockThreshold,
      has_variants: false,
      is_active: true,
    });

    setSaving(false);

    if (error) {
      Alert.alert("Could not add product", error.message);
      return;
    }

    setName("");
    setSku("");
    setPrice("");
    setThreshold("5");
    setModalVisible(false);

    await loadProducts();

    Alert.alert("Success", "Product added successfully.");
  }

  const filteredProducts = products.filter((product) => {
    const query = search.toLowerCase();

    return (
      product.name.toLowerCase().includes(query) ||
      (product.sku ?? "").toLowerCase().includes(query)
    );
  });

  const currency = activeBusiness?.base_currency ?? "NGN";

  function formatPrice(value: number) {
    try {
      return new Intl.NumberFormat("en-NG", {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
      }).format(value);
    } catch {
      return `${currency} ${value.toLocaleString()}`;
    }
  }

  if (businessLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View>
          <Text style={styles.heading}>Inventory</Text>
          <Text style={styles.subtitle}>Manage your products and pricing</Text>
        </View>

        <Pressable
          style={styles.addButton}
          onPress={() => setModalVisible(true)}
        >
          <Plus color="#FFFFFF" size={21} />
          <Text style={styles.addButtonText}>Add</Text>
        </Pressable>
      </View>

      <View style={styles.summary}>
        <View style={styles.summaryIcon}>
          <Package color="#2563EB" size={23} />
        </View>
        <View>
          <Text style={styles.summaryValue}>{products.length}</Text>
          <Text style={styles.summaryLabel}>Total products</Text>
        </View>
      </View>

      <View style={styles.searchBox}>
        <Search color="#94A3B8" size={20} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search products or SKU..."
          placeholderTextColor="#94A3B8"
          value={search}
          onChangeText={setSearch}
        />
        {search.length > 0 && (
          <Pressable onPress={() => setSearch("")}>
            <X color="#64748B" size={18} />
          </Pressable>
        )}
      </View>

      <View style={styles.listHeader}>
        <Text style={styles.sectionTitle}>All Products</Text>
        <Text style={styles.count}>{filteredProducts.length} products</Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#2563EB" />
          <Text style={styles.subtitle}>Loading products...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredProducts}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadProducts();
              }}
            />
          }
          renderItem={({ item }) => (
            <View style={styles.productCard}>
              <View style={styles.productIcon}>
                <Package color="#475569" size={22} />
              </View>

              <View style={styles.productInfo}>
                <Text style={styles.productName}>{item.name}</Text>
                <Text style={styles.productSku}>
                  SKU: {item.sku || "Not assigned"}
                </Text>
                <Text style={styles.productPrice}>
                  {formatPrice(Number(item.selling_price))}
                </Text>
              </View>

              <View
                style={[
                  styles.status,
                  item.is_active ? styles.activeStatus : styles.inactiveStatus,
                ]}
              >
                <Text
                  style={[
                    styles.statusText,
                    !item.is_active && styles.inactiveText,
                  ]}
                >
                  {item.is_active ? "Active" : "Inactive"}
                </Text>
              </View>
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Archive color="#94A3B8" size={42} />
              <Text style={styles.emptyTitle}>
                {search ? "No matching products" : "No products yet"}
              </Text>
              <Text style={styles.subtitle}>
                {search
                  ? "Try another search term."
                  : "Add your first product to get started."}
              </Text>
              {!search && (
                <Pressable
                  style={styles.emptyButton}
                  onPress={() => setModalVisible(true)}
                >
                  <Text style={styles.emptyButtonText}>
                    Add your first product
                  </Text>
                </Pressable>
              )}
            </View>
          }
        />
      )}

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add New Product</Text>
              <Pressable onPress={() => setModalVisible(false)}>
                <X color="#64748B" size={23} />
              </Pressable>
            </View>

            <Text style={styles.label}>Product name *</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Bottled Water"
              value={name}
              onChangeText={setName}
            />

            <Text style={styles.label}>SKU (optional)</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. WAT-001"
              value={sku}
              onChangeText={setSku}
              autoCapitalize="characters"
            />

            <Text style={styles.label}>Selling price *</Text>
            <TextInput
              style={styles.input}
              placeholder="0.00"
              keyboardType="decimal-pad"
              value={price}
              onChangeText={setPrice}
            />

            <Text style={styles.label}>Low stock alert threshold</Text>
            <TextInput
              style={styles.input}
              placeholder="5"
              keyboardType="decimal-pad"
              value={threshold}
              onChangeText={setThreshold}
            />

            <Pressable
              style={[styles.saveButton, saving && { opacity: 0.6 }]}
              onPress={handleAddProduct}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.saveButtonText}>Save Product</Text>
              )}
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F8FAFC", paddingTop: 58 },
  header: {
    paddingHorizontal: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  heading: { fontSize: 27, fontWeight: "800", color: "#0F172A" },
  subtitle: { color: "#64748B", fontSize: 13, marginTop: 5 },
  addButton: {
    backgroundColor: "#2563EB",
    paddingHorizontal: 15,
    paddingVertical: 11,
    borderRadius: 11,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  addButtonText: { color: "#FFFFFF", fontWeight: "700" },
  summary: {
    margin: 20,
    marginBottom: 16,
    backgroundColor: "#FFFFFF",
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 17,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  summaryIcon: {
    width: 46,
    height: 46,
    borderRadius: 13,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
  },
  summaryValue: { fontSize: 22, fontWeight: "800", color: "#0F172A" },
  summaryLabel: { color: "#64748B", fontSize: 12 },
  searchBox: {
    marginHorizontal: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    paddingHorizontal: 13,
    height: 49,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  searchInput: { flex: 1, color: "#0F172A", fontSize: 14 },
  listHeader: {
    paddingHorizontal: 20,
    marginTop: 25,
    marginBottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionTitle: { color: "#0F172A", fontWeight: "800", fontSize: 17 },
  count: { color: "#64748B", fontSize: 12 },
  list: { paddingHorizontal: 20, paddingBottom: 35, flexGrow: 1 },
  productCard: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 13,
    padding: 14,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  productIcon: {
    height: 43,
    width: 43,
    borderRadius: 12,
    backgroundColor: "#F1F5F9",
    justifyContent: "center",
    alignItems: "center",
  },
  productInfo: { flex: 1 },
  productName: { color: "#0F172A", fontWeight: "700", fontSize: 14 },
  productSku: { color: "#94A3B8", fontSize: 11, marginTop: 4 },
  productPrice: {
    color: "#2563EB",
    fontWeight: "700",
    fontSize: 13,
    marginTop: 6,
  },
  status: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 20 },
  activeStatus: { backgroundColor: "#DCFCE7" },
  inactiveStatus: { backgroundColor: "#F1F5F9" },
  statusText: { color: "#15803D", fontSize: 10, fontWeight: "700" },
  inactiveText: { color: "#64748B" },
  empty: { alignItems: "center", paddingTop: 65 },
  emptyTitle: {
    color: "#0F172A",
    fontWeight: "700",
    fontSize: 17,
    marginTop: 15,
  },
  emptyButton: {
    backgroundColor: "#2563EB",
    padding: 13,
    borderRadius: 10,
    marginTop: 18,
  },
  emptyButtonText: { color: "#FFFFFF", fontWeight: "700" },
  center: { flex: 1, justifyContent: "center", alignItems: "center", gap: 10 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.5)",
    justifyContent: "flex-end",
  },
  modal: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 22,
    paddingBottom: 35,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  modalTitle: { color: "#0F172A", fontSize: 20, fontWeight: "800" },
  label: {
    color: "#334155",
    fontWeight: "600",
    fontSize: 13,
    marginBottom: 7,
    marginTop: 12,
  },
  input: {
    height: 47,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 10,
    paddingHorizontal: 13,
    color: "#0F172A",
    backgroundColor: "#FFFFFF",
  },
  saveButton: {
    backgroundColor: "#2563EB",
    height: 50,
    borderRadius: 11,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 24,
  },
  saveButtonText: { color: "#FFFFFF", fontWeight: "800" },
});
