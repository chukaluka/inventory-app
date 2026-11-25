import { useState } from "react";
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
import {
  ArrowLeft,
  Building2,
  Check,
  ChevronDown,
  Coins,
  FileText,
} from "lucide-react-native";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth-context";
import { useBusiness } from "@/lib/business-context";
import Screen from "@/components/screen";

const CURRENCIES = [
  { code: "NGN", name: "Nigerian Naira", symbol: "₦" },
  { code: "USD", name: "US Dollar", symbol: "$" },
  { code: "GBP", name: "British Pound", symbol: "£" },
  { code: "EUR", name: "Euro", symbol: "€" },
  { code: "CAD", name: "Canadian Dollar", symbol: "$" },
  { code: "GHS", name: "Ghanaian Cedi", symbol: "₵" },
  { code: "KES", name: "Kenyan Shilling", symbol: "KSh" },
  { code: "ZAR", name: "South African Rand", symbol: "R" },
];

export default function CreateBusiness() {
  const { user } = useAuth();
  const { refreshBusinesses } = useBusiness();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [currency, setCurrency] = useState("NGN");
  const [currencyVisible, setCurrencyVisible] = useState(false);
  const [loading, setLoading] = useState(false);

  const selectedCurrency =
    CURRENCIES.find((item) => item.code === currency) ?? CURRENCIES[0];

  const handleCreateBusiness = async () => {
    const businessName = name.trim();
    const currencyCode = currency.trim().toUpperCase();

    if (!businessName) {
      Alert.alert("Required", "Please enter a business name.");
      return;
    }

    setLoading(true);

    try {
      const {
        data: { user: authUser },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;

      if (!authUser) {
        throw new Error(
          "No authenticated Supabase user found. Please log in again.",
        );
      }

      console.log("Session user ID:", authUser.id);
      console.log("Context user ID:", user?.id);

      const { data: sessionData } = await supabase.auth.getSession();

      console.log("JWT role:", sessionData.session?.user?.role);
      console.log("Access token exists:", !!sessionData.session?.access_token);

      const { error } = await supabase.from("businesses").insert({
        name: businessName,
        description: description.trim() || null,
        base_currency: currencyCode,
        owner_id: authUser.id,
      });

      if (error) throw error;

      await refreshBusinesses();
      router.replace("/");
    } catch (error: any) {
      console.error("CREATE BUSINESS ERROR:", error);

      Alert.alert(
        "Unable to create business",
        error?.message || "Something went wrong. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Screen style={styles.screen}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            style={styles.backButton}
            onPress={() => router.back()}
            disabled={loading}
          >
            <ArrowLeft size={21} color="#334155" />
            <Text style={styles.backText}>Back</Text>
          </Pressable>

          <View style={styles.hero}>
            <View style={styles.heroIcon}>
              <Building2 size={30} color="#2563EB" />
            </View>

            <Text style={styles.title}>Create a business</Text>
            <Text style={styles.subtitle}>
              Set up a workspace to manage your products, inventory, sales and
              business records.
            </Text>
          </View>

          <View style={styles.form}>
            <View style={styles.field}>
              <Text style={styles.label}>Business name</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="e.g. Chuka Stores"
                placeholderTextColor="#94A3B8"
                autoCapitalize="words"
                maxLength={80}
                style={styles.input}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>
                Description <Text style={styles.optional}>(Optional)</Text>
              </Text>
              <View style={[styles.inputWrapper, styles.descriptionWrapper]}>
                <FileText size={19} color="#94A3B8" />
                <TextInput
                  value={description}
                  onChangeText={setDescription}
                  placeholder="Briefly describe your business"
                  placeholderTextColor="#94A3B8"
                  multiline
                  maxLength={300}
                  textAlignVertical="top"
                  style={styles.descriptionInput}
                />
              </View>
              <Text style={styles.characterCount}>
                {description.length}/300
              </Text>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Business currency</Text>
              <Text style={styles.fieldHint}>
                Used as the main currency for your business reports.
              </Text>

              <Pressable
                style={styles.currencyButton}
                onPress={() => setCurrencyVisible(true)}
              >
                <View style={styles.currencySymbol}>
                  <Text style={styles.currencySymbolText}>
                    {selectedCurrency.symbol}
                  </Text>
                </View>

                <View style={styles.currencyInfo}>
                  <Text style={styles.currencyCode}>
                    {selectedCurrency.code}
                  </Text>
                  <Text style={styles.currencyName}>
                    {selectedCurrency.name}
                  </Text>
                </View>

                <ChevronDown size={20} color="#64748B" />
              </Pressable>
            </View>

            <View style={styles.infoCard}>
              <Coins size={20} color="#2563EB" />
              <Text style={styles.infoText}>
                Your base currency cannot be changed casually after recording
                transactions. Choose carefully.
              </Text>
            </View>

            <Pressable
              style={[
                styles.createButton,
                (loading || !name.trim()) && styles.createButtonDisabled,
              ]}
              onPress={handleCreateBusiness}
              disabled={loading || !name.trim()}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.createButtonText}>Create business</Text>
              )}
            </Pressable>
          </View>
        </ScrollView>

        <Modal
          visible={currencyVisible}
          transparent
          animationType="slide"
          onRequestClose={() => setCurrencyVisible(false)}
        >
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setCurrencyVisible(false)}
          >
            <Pressable style={styles.modalSheet} onPress={() => {}}>
              <View style={styles.modalHandle} />

              <Text style={styles.modalTitle}>Choose currency</Text>
              <Text style={styles.modalSubtitle}>
                Select the main currency for this business.
              </Text>

              {CURRENCIES.map((item) => {
                const selected = item.code === currency;

                return (
                  <Pressable
                    key={item.code}
                    style={[
                      styles.currencyOption,
                      selected && styles.currencyOptionSelected,
                    ]}
                    onPress={() => {
                      setCurrency(item.code);
                      setCurrencyVisible(false);
                    }}
                  >
                    <View style={styles.optionSymbol}>
                      <Text style={styles.optionSymbolText}>{item.symbol}</Text>
                    </View>

                    <View style={styles.optionInfo}>
                      <Text style={styles.optionCode}>{item.code}</Text>
                      <Text style={styles.optionName}>{item.name}</Text>
                    </View>

                    {selected && <Check size={20} color="#2563EB" />}
                  </Pressable>
                );
              })}
            </Pressable>
          </Pressable>
        </Modal>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  content: {
    paddingTop: 12,
    paddingBottom: 40,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    paddingVertical: 10,
  },
  backText: {
    color: "#334155",
    fontSize: 14,
    fontWeight: "600",
    marginLeft: 8,
  },
  hero: {
    marginTop: 28,
    marginBottom: 32,
  },
  heroIcon: {
    width: 62,
    height: 62,
    borderRadius: 19,
    backgroundColor: "#DBEAFE",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  title: {
    color: "#0F172A",
    fontSize: 28,
    fontWeight: "800",
  },
  subtitle: {
    color: "#64748B",
    fontSize: 14,
    lineHeight: 22,
    marginTop: 9,
  },
  form: {
    gap: 23,
  },
  field: {
    gap: 9,
  },
  label: {
    color: "#1E293B",
    fontSize: 14,
    fontWeight: "700",
  },
  optional: {
    color: "#94A3B8",
    fontWeight: "400",
  },
  input: {
    height: 54,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 15,
    color: "#0F172A",
    fontSize: 15,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 13,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 15,
  },
  descriptionWrapper: {
    alignItems: "flex-start",
    paddingTop: 15,
    minHeight: 115,
  },
  descriptionInput: {
    flex: 1,
    color: "#0F172A",
    fontSize: 14,
    padding: 0,
    marginLeft: 11,
    minHeight: 85,
  },
  characterCount: {
    textAlign: "right",
    color: "#94A3B8",
    fontSize: 11,
  },
  fieldHint: {
    color: "#64748B",
    fontSize: 12,
    marginTop: -3,
  },
  currencyButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 13,
    padding: 12,
  },
  currencySymbol: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
  },
  currencySymbolText: {
    color: "#2563EB",
    fontSize: 19,
    fontWeight: "700",
  },
  currencyInfo: {
    flex: 1,
    marginLeft: 12,
  },
  currencyCode: {
    color: "#0F172A",
    fontSize: 14,
    fontWeight: "700",
  },
  currencyName: {
    color: "#64748B",
    fontSize: 12,
    marginTop: 3,
  },
  infoCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#EFF6FF",
    borderRadius: 13,
    padding: 14,
    gap: 11,
  },
  infoText: {
    flex: 1,
    color: "#475569",
    fontSize: 12,
    lineHeight: 19,
  },
  createButton: {
    height: 54,
    borderRadius: 13,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 3,
  },
  createButtonDisabled: {
    opacity: 0.55,
  },
  createButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(15, 23, 42, 0.45)",
  },
  modalSheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 30,
  },
  modalHandle: {
    width: 42,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#CBD5E1",
    alignSelf: "center",
    marginBottom: 20,
  },
  modalTitle: {
    color: "#0F172A",
    fontSize: 20,
    fontWeight: "800",
  },
  modalSubtitle: {
    color: "#64748B",
    fontSize: 13,
    marginTop: 5,
    marginBottom: 16,
  },
  currencyOption: {
    flexDirection: "row",
    alignItems: "center",
    padding: 11,
    borderRadius: 12,
    marginBottom: 7,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  currencyOptionSelected: {
    backgroundColor: "#EFF6FF",
    borderColor: "#BFDBFE",
  },
  optionSymbol: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  optionSymbolText: {
    color: "#334155",
    fontSize: 16,
    fontWeight: "700",
  },
  optionInfo: {
    flex: 1,
    marginLeft: 11,
  },
  optionCode: {
    color: "#0F172A",
    fontSize: 14,
    fontWeight: "700",
  },
  optionName: {
    color: "#64748B",
    fontSize: 12,
    marginTop: 2,
  },
});
