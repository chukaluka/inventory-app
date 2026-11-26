import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import {
  Building2,
  Check,
  ChevronDown,
  LogOut,
  Plus,
} from "lucide-react-native";
import { supabase } from "@/lib/supabase";
import { useBusiness } from "@/lib/business-context";

export default function Dashboard() {
  const { businesses, activeBusiness, role, loading, switchBusiness } =
    useBusiness();

  const [switcherVisible, setSwitcherVisible] = useState(false);
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [summary, setSummary] = useState<any>({});
  const [summaryLoading, setSummaryLoading] = useState(false);

  useEffect(() => {
    if (!activeBusiness?.id) return;
    let mounted = true;
    async function loadSummary() {
      setSummaryLoading(true);
      const now = new Date();
      const start = new Date(now); start.setHours(0, 0, 0, 0);
      const end = new Date(now); end.setHours(23, 59, 59, 999);
      const [sales, inventory, credit] = await Promise.all([
        supabase.rpc('get_sales_summary', { p_business_id: activeBusiness!.id, p_start_date: start.toISOString(), p_end_date: end.toISOString() }),
        supabase.rpc('get_inventory_summary', { p_business_id: activeBusiness!.id }),
        supabase.rpc('get_credit_summary', { p_business_id: activeBusiness!.id }),
      ]);
      if (!mounted) return;
      if (!sales.error && !inventory.error && !credit.error) {
        const one = (value: any) => Array.isArray(value) ? value[0] : value;
        setSummary({ sales: one(sales.data) ?? {}, inventory: one(inventory.data) ?? {}, credit: one(credit.data) ?? {} });
      }
      setSummaryLoading(false);
    }
    loadSummary();
    return () => { mounted = false; };
  }, [activeBusiness?.id]);

  const formatMoney = (value: number | string | undefined) => {
    const amount = Number(value ?? 0);
    try { return new Intl.NumberFormat('en-NG', { style: 'currency', currency: activeBusiness?.base_currency ?? 'NGN', maximumFractionDigits: 0 }).format(amount); }
    catch { return `${activeBusiness?.base_currency ?? 'NGN'} ${amount.toLocaleString()}`; }
  };

  async function handleSwitchBusiness(businessId: string) {
    if (businessId === activeBusiness?.id) {
      setSwitcherVisible(false);
      return;
    }

    try {
      setSwitchingId(businessId);
      await switchBusiness(businessId);
      setSwitcherVisible(false);
    } catch (error) {
      Alert.alert(
        "Unable to switch business",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      setSwitchingId(null);
    }
  }

  function handleCreateBusiness() {
    setSwitcherVisible(false);
    router.push("/create-business");
  }

  async function handleSignOut() {
    Alert.alert("Sign out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: async () => {
          setSigningOut(true);
          const { error } = await supabase.auth.signOut();
          setSigningOut(false);

          if (error) {
            Alert.alert("Sign out failed", error.message);
            return;
          }

          router.replace("/login");
        },
      },
    ]);
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.loadingText}>Loading your business...</Text>
      </View>
    );
  }

  if (!activeBusiness) {
    return (
      <View style={styles.emptyContainer}>
        <Building2 size={42} color="#64748B" />
        <Text style={styles.emptyTitle}>No business found</Text>
        <Text style={styles.emptyText}>Create a business to get started.</Text>
        <Pressable style={styles.primaryButton} onPress={handleCreateBusiness}>
          <Text style={styles.primaryButtonText}>Create business</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.topRow}>
          <View>
            <Text style={styles.greeting}>Welcome back</Text>
            <Text style={styles.heading}>Dashboard</Text>
          </View>

          <Pressable
            style={styles.logoutButton}
            onPress={handleSignOut}
            disabled={signingOut}
          >
            {signingOut ? (
              <ActivityIndicator color="#475569" />
            ) : (
              <LogOut size={20} color="#475569" />
            )}
          </Pressable>
        </View>

        <Pressable
          style={styles.businessCard}
          onPress={() => setSwitcherVisible(true)}
        >
          <View style={styles.businessIcon}>
            <Building2 size={22} color="#2563EB" />
          </View>

          <View style={styles.businessInfo}>
            <Text style={styles.businessLabel}>CURRENT BUSINESS</Text>
            <Text style={styles.businessName} numberOfLines={1}>
              {activeBusiness.name}
            </Text>
            <Text style={styles.businessRole}>
              {role ? role.charAt(0).toUpperCase() + role.slice(1) : ""}
              {" · "}
              {activeBusiness.base_currency}
            </Text>
          </View>

          <ChevronDown size={21} color="#475569" />
        </Pressable>

        <Text style={styles.sectionTitle}>Your workspace</Text>
        <View style={styles.analyticsGrid}>
          <View style={styles.analyticsCard}><Text style={styles.analyticsLabel}>Today's revenue</Text><Text style={styles.analyticsValue}>{summaryLoading ? '—' : formatMoney(summary.sales?.total_revenue)}</Text></View>
          <View style={styles.analyticsCard}><Text style={styles.analyticsLabel}>Today's gross profit</Text><Text style={styles.analyticsValue}>{summaryLoading ? '—' : formatMoney(summary.sales?.gross_profit)}</Text></View>
          <View style={styles.analyticsCard}><Text style={styles.analyticsLabel}>Stock quantity</Text><Text style={styles.analyticsValue}>{summaryLoading ? '—' : Number(summary.inventory?.total_stock_quantity ?? 0).toLocaleString()}</Text></View>
          <View style={styles.analyticsCard}><Text style={styles.analyticsLabel}>Outstanding credit</Text><Text style={styles.analyticsValue}>{summaryLoading ? '—' : formatMoney(summary.credit?.outstanding_balance)}</Text></View>
        </View>
        <View style={styles.quickActions}>
          <Pressable style={styles.quickButton} onPress={() => router.push('/reports')}><Text style={styles.quickButtonText}>View reports</Text></Pressable>
          <Pressable style={styles.quickButtonSecondary} onPress={() => router.push('/purchases')}><Text style={styles.quickButtonSecondaryText}>Record purchase</Text></Pressable>
        </View>
      </ScrollView>

      <Modal
        visible={switcherVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setSwitcherVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setSwitcherVisible(false)}
        >
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Switch business</Text>
            <Text style={styles.modalSubtitle}>
              Choose which business you want to manage.
            </Text>

            {businesses.map((business) => {
              const isActive = business.id === activeBusiness.id;
              const isSwitching = switchingId === business.id;

              return (
                <Pressable
                  key={business.id}
                  style={[
                    styles.businessOption,
                    isActive && styles.businessOptionActive,
                  ]}
                  onPress={() => handleSwitchBusiness(business.id)}
                  disabled={!!switchingId}
                >
                  <View style={styles.optionIcon}>
                    <Building2 size={19} color="#2563EB" />
                  </View>

                  <View style={styles.optionInfo}>
                    <Text style={styles.optionName}>{business.name}</Text>
                    <Text style={styles.optionRole}>
                      {business.role} · {business.base_currency}
                    </Text>
                  </View>

                  {isSwitching ? (
                    <ActivityIndicator color="#2563EB" />
                  ) : isActive ? (
                    <Check size={20} color="#2563EB" />
                  ) : null}
                </Pressable>
              );
            })}

            <Pressable
              style={styles.createBusinessButton}
              onPress={handleCreateBusiness}
            >
              <Plus size={19} color="#2563EB" />
              <Text style={styles.createBusinessText}>
                Add another business
              </Text>
            </Pressable>

            <Pressable
              style={styles.cancelButton}
              onPress={() => setSwitcherVisible(false)}
            >
              <Text style={styles.cancelText}>Close</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  content: { padding: 20, paddingBottom: 40 },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  loadingText: { marginTop: 12, color: "#64748B", fontSize: 14 },
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    padding: 24,
  },
  emptyTitle: {
    color: "#0F172A",
    fontSize: 21,
    fontWeight: "700",
    marginTop: 16,
  },
  emptyText: { color: "#64748B", marginTop: 8, marginBottom: 20 },
  primaryButton: {
    backgroundColor: "#2563EB",
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: 12,
  },
  primaryButtonText: { color: "#FFFFFF", fontWeight: "700" },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 24,
  },
  greeting: { color: "#64748B", fontSize: 14 },
  heading: {
    color: "#0F172A",
    fontSize: 28,
    fontWeight: "800",
    marginTop: 3,
  },
  logoutButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  businessCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  businessIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  businessInfo: { flex: 1 },
  businessLabel: {
    color: "#94A3B8",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
  },
  businessName: {
    color: "#0F172A",
    fontSize: 17,
    fontWeight: "700",
    marginTop: 4,
  },
  businessRole: { color: "#64748B", fontSize: 12, marginTop: 4 },
  sectionTitle: {
    color: "#0F172A",
    fontSize: 17,
    fontWeight: "700",
    marginTop: 30,
    marginBottom: 12,
  },
  analyticsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  analyticsCard: { width: '48%', flexGrow: 1, backgroundColor: '#FFFFFF', borderRadius: 15, padding: 15, borderWidth: 1, borderColor: '#E2E8F0', minHeight: 94, justifyContent: 'space-between' },
  analyticsLabel: { color: '#64748B', fontSize: 11, fontWeight: '600' },
  analyticsValue: { color: '#172033', fontSize: 17, fontWeight: '800', marginTop: 12 },
  quickActions: { flexDirection: 'row', gap: 9, marginTop: 14 },
  quickButton: { flex: 1, height: 46, borderRadius: 11, backgroundColor: '#2563EB', alignItems: 'center', justifyContent: 'center' },
  quickButtonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
  quickButtonSecondary: { flex: 1, height: 46, borderRadius: 11, backgroundColor: '#EFF6FF', alignItems: 'center', justifyContent: 'center' },
  quickButtonSecondaryText: { color: '#1D4ED8', fontWeight: '800', fontSize: 12 },
  placeholderCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 22,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    alignItems: "flex-start",
  },
  placeholderTitle: {
    color: "#0F172A",
    fontSize: 16,
    fontWeight: "700",
    marginTop: 14,
  },
  placeholderText: {
    color: "#64748B",
    fontSize: 13,
    lineHeight: 20,
    marginTop: 6,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(15, 23, 42, 0.4)",
  },
  modalSheet: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  modalHandle: {
    width: 42,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#CBD5E1",
    alignSelf: "center",
    marginBottom: 20,
  },
  modalTitle: { color: "#0F172A", fontSize: 20, fontWeight: "800" },
  modalSubtitle: {
    color: "#64748B",
    fontSize: 13,
    marginTop: 5,
    marginBottom: 18,
  },
  businessOption: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 13,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  businessOptionActive: {
    backgroundColor: "#EFF6FF",
    borderColor: "#BFDBFE",
  },
  optionIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },
  optionInfo: { flex: 1 },
  optionName: { color: "#0F172A", fontSize: 14, fontWeight: "700" },
  optionRole: {
    color: "#64748B",
    fontSize: 12,
    marginTop: 3,
    textTransform: "capitalize",
  },
  createBusinessButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 15,
    marginTop: 6,
  },
  createBusinessText: {
    color: "#2563EB",
    fontWeight: "700",
    marginLeft: 9,
  },
  cancelButton: {
    alignItems: "center",
    paddingVertical: 13,
    backgroundColor: "#F1F5F9",
    borderRadius: 12,
    marginTop: 8,
  },
  cancelText: { color: "#334155", fontWeight: "700" },
});
