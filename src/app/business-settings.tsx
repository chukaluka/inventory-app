import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { ArrowLeft, Check, ChevronDown, Store } from "lucide-react-native";
import Screen from "@/components/screen";
import { supabase } from "@/lib/supabase";
import { useBusiness } from "@/lib/business-context";

const CURRENCIES = [
  { code: "NGN", name: "Nigerian Naira", symbol: "₦" },
  { code: "USD", name: "US Dollar", symbol: "$" },
  { code: "GBP", name: "British Pound", symbol: "£" },
  { code: "EUR", name: "Euro", symbol: "€" },
  { code: "CAD", name: "Canadian Dollar", symbol: "C$" },
  { code: "GHS", name: "Ghanaian Cedi", symbol: "GH₵" },
  { code: "KES", name: "Kenyan Shilling", symbol: "KSh" },
  { code: "ZAR", name: "South African Rand", symbol: "R" },
];

export default function BusinessSettingsScreen() {
  const { activeBusiness, role, refreshBusinesses } = useBusiness();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [currency, setCurrency] = useState("NGN");
  const [currencyModalVisible, setCurrencyModalVisible] = useState(false);
  const [saving, setSaving] = useState(false);

  const isOwner = role === "owner";

  useEffect(() => {
    if (activeBusiness) {
      setName(activeBusiness.name);
      setDescription(activeBusiness.description ?? "");
      setCurrency(activeBusiness.base_currency);
    }
  }, [
    activeBusiness?.id,
    activeBusiness?.name,
    activeBusiness?.description,
    activeBusiness?.base_currency,
  ]);

  const selectedCurrency = CURRENCIES.find(
    (item) => item.code === currency,
  ) ?? {
    code: currency,
    name: currency,
    symbol: currency,
  };

  const handleSave = async () => {
    if (!activeBusiness || !isOwner) return;

    const trimmedName = name.trim();

    if (!trimmedName) {
      Alert.alert("Business name required", "Enter a name for your business.");
      return;
    }

    setSaving(true);

    try {
      const { error } = await supabase
        .from("businesses")
        .update({
          name: trimmedName,
          description: description.trim() || null,
          base_currency: currency,
          updated_at: new Date().toISOString(),
        })
        .eq("id", activeBusiness.id);

      if (error) throw error;

      await refreshBusinesses(activeBusiness.id);

      Alert.alert("Changes saved", "Your business settings have been updated.");
    } catch (error: any) {
      Alert.alert(
        "Unable to save",
        error?.message ?? "Something went wrong. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  if (!activeBusiness) {
    return (
      <Screen centered>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.loadingText}>Loading business...</Text>
      </Screen>
    );
  }

  return (
    <Screen>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <Pressable onPress={() => router.back()} style={styles.backButton}>
              <ArrowLeft size={21} color="#172033" />
            </Pressable>

            <View style={styles.headerText}>
              <Text style={styles.headerTitle}>Business settings</Text>
              <Text style={styles.headerSubtitle}>
                Manage your business information
              </Text>
            </View>
          </View>

          <View style={styles.businessCard}>
            <View style={styles.businessIcon}>
              <Store size={25} color="#2563EB" />
            </View>
            <View style={styles.businessInfo}>
              <Text style={styles.businessName}>{activeBusiness.name}</Text>
              <Text style={styles.businessMeta}>
                {activeBusiness.base_currency} · {role}
              </Text>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Business information</Text>
            <Text style={styles.sectionDescription}>
              These details identify your business across the app.
            </Text>

            <Text style={styles.label}>Business name</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Enter business name"
              placeholderTextColor="#98A2B3"
              editable={isOwner}
              style={[styles.input, !isOwner && styles.disabledInput]}
            />

            <Text style={styles.label}>Description</Text>
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="What does your business do?"
              placeholderTextColor="#98A2B3"
              editable={isOwner}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              style={[
                styles.input,
                styles.descriptionInput,
                !isOwner && styles.disabledInput,
              ]}
            />

            <Text style={styles.label}>Base currency</Text>
            <Pressable
              disabled={!isOwner}
              onPress={() => setCurrencyModalVisible(true)}
              style={[styles.currencyButton, !isOwner && styles.disabledInput]}
            >
              <View>
                <Text style={styles.currencyCode}>
                  {selectedCurrency.code} · {selectedCurrency.symbol}
                </Text>
                <Text style={styles.currencyName}>{selectedCurrency.name}</Text>
              </View>
              {isOwner && <ChevronDown size={20} color="#667085" />}
            </Pressable>

            <Text style={styles.helperText}>
              Your base currency is used when calculating business reports.
              Changing it does not convert historical transactions.
            </Text>
          </View>

          {!isOwner && (
            <View style={styles.notice}>
              <Text style={styles.noticeTitle}>View-only access</Text>
              <Text style={styles.noticeText}>
                Only the business owner can change these settings.
              </Text>
            </View>
          )}

          {isOwner && (
            <Pressable
              onPress={handleSave}
              disabled={saving}
              style={[styles.saveButton, saving && styles.saveButtonDisabled]}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Check size={19} color="#FFFFFF" />
                  <Text style={styles.saveButtonText}>Save changes</Text>
                </>
              )}
            </Pressable>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={currencyModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCurrencyModalVisible(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setCurrencyModalVisible(false)}
        >
          <Pressable style={styles.modalContent} onPress={() => {}}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Select base currency</Text>
            <Text style={styles.modalSubtitle}>
              Choose the primary currency for this business.
            </Text>

            {CURRENCIES.map((item) => {
              const selected = item.code === currency;

              return (
                <Pressable
                  key={item.code}
                  onPress={() => {
                    setCurrency(item.code);
                    setCurrencyModalVisible(false);
                  }}
                  style={[
                    styles.currencyOption,
                    selected && styles.selectedCurrencyOption,
                  ]}
                >
                  <View>
                    <Text style={styles.currencyOptionCode}>
                      {item.code} · {item.symbol}
                    </Text>
                    <Text style={styles.currencyOptionName}>{item.name}</Text>
                  </View>
                  {selected && <Check size={19} color="#2563EB" />}
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingTop: 12, paddingBottom: 40 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 25,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#F2F4F7",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
  },
  headerText: { flex: 1 },
  headerTitle: { fontSize: 22, fontWeight: "800", color: "#101828" },
  headerSubtitle: { fontSize: 13, color: "#667085", marginTop: 3 },
  businessCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 17,
    borderRadius: 18,
    backgroundColor: "#EFF6FF",
    marginBottom: 27,
  },
  businessIcon: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: "#DBEAFE",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
  },
  businessInfo: { flex: 1 },
  businessName: { fontSize: 16, fontWeight: "700", color: "#172033" },
  businessMeta: {
    fontSize: 12,
    color: "#475467",
    marginTop: 5,
    textTransform: "capitalize",
  },
  section: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#EAECF0",
    borderRadius: 18,
    padding: 18,
  },
  sectionTitle: { fontSize: 17, fontWeight: "700", color: "#101828" },
  sectionDescription: {
    fontSize: 13,
    color: "#667085",
    lineHeight: 19,
    marginTop: 5,
    marginBottom: 22,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#344054",
    marginBottom: 8,
    marginTop: 15,
  },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: "#D0D5DD",
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 14,
    color: "#101828",
    backgroundColor: "#FFFFFF",
  },
  descriptionInput: {
    minHeight: 105,
    paddingTop: 13,
  },
  disabledInput: {
    backgroundColor: "#F2F4F7",
    color: "#667085",
  },
  currencyButton: {
    minHeight: 64,
    borderWidth: 1,
    borderColor: "#D0D5DD",
    borderRadius: 12,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  currencyCode: { fontSize: 14, fontWeight: "700", color: "#101828" },
  currencyName: { fontSize: 12, color: "#667085", marginTop: 4 },
  helperText: {
    color: "#667085",
    fontSize: 11,
    lineHeight: 17,
    marginTop: 10,
  },
  notice: {
    padding: 15,
    borderRadius: 14,
    backgroundColor: "#FFFAEB",
    marginTop: 18,
  },
  noticeTitle: { color: "#93370D", fontWeight: "700", fontSize: 13 },
  noticeText: { color: "#93370D", fontSize: 12, marginTop: 5 },
  saveButton: {
    height: 54,
    borderRadius: 14,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 9,
    marginTop: 22,
  },
  saveButtonDisabled: { opacity: 0.65 },
  saveButtonText: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
  loadingText: { color: "#667085", marginTop: 12 },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(16,24,40,0.45)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 35,
  },
  modalHandle: {
    width: 40,
    height: 5,
    borderRadius: 5,
    backgroundColor: "#D0D5DD",
    alignSelf: "center",
    marginBottom: 20,
  },
  modalTitle: { fontSize: 19, fontWeight: "800", color: "#101828" },
  modalSubtitle: {
    fontSize: 13,
    color: "#667085",
    marginTop: 5,
    marginBottom: 15,
  },
  currencyOption: {
    minHeight: 63,
    borderBottomWidth: 1,
    borderBottomColor: "#F2F4F7",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  selectedCurrencyOption: { backgroundColor: "#F8FAFF" },
  currencyOptionCode: { fontSize: 14, fontWeight: "700", color: "#101828" },
  currencyOptionName: { fontSize: 12, color: "#667085", marginTop: 4 },
});
