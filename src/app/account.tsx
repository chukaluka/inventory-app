import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { ArrowLeft, Check, UserRound } from "lucide-react-native";
import Screen from "@/components/screen";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth-context";

export default function AccountScreen() {
  const { user } = useAuth();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadProfile();
  }, [user?.id]);

  const loadProfile = async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("full_name, phone")
        .eq("id", user.id)
        .maybeSingle();

      if (error) throw error;

      setFullName(data?.full_name ?? "");
      setPhone(data?.phone ?? "");
    } catch (error: any) {
      Alert.alert(
        "Unable to load profile",
        error?.message ?? "Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const saveProfile = async () => {
    if (!user) return;

    if (!fullName.trim()) {
      Alert.alert("Name required", "Please enter your full name.");
      return;
    }

    setSaving(true);

    try {
      const { data, error } = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim(),
          phone: phone.trim() || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", user.id)
        .select("id")
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        throw new Error(
          "Your profile record was not found. Please contact support.",
        );
      }

      Alert.alert("Profile updated", "Your account details have been saved.");
    } catch (error: any) {
      Alert.alert(
        "Unable to save profile",
        error?.message ?? "Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Screen centered>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.loadingText}>Loading your profile...</Text>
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
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
        >
          <View style={styles.header}>
            <Pressable onPress={() => router.back()} style={styles.backButton}>
              <ArrowLeft size={21} color="#172033" />
            </Pressable>

            <View>
              <Text style={styles.title}>My account</Text>
              <Text style={styles.subtitle}>
                Manage your personal information
              </Text>
            </View>
          </View>

          <View style={styles.profileCard}>
            <View style={styles.avatar}>
              <UserRound size={32} color="#2563EB" />
            </View>
            <Text style={styles.profileName}>
              {fullName.trim() || "Your profile"}
            </Text>
            <Text style={styles.email}>{user?.email ?? ""}</Text>
            <Text style={styles.accountLabel}>Personal account</Text>
          </View>

          <View style={styles.formCard}>
            <Text style={styles.sectionTitle}>Personal information</Text>
            <Text style={styles.sectionDescription}>
              Keep your account information up to date.
            </Text>

            <Text style={styles.label}>Email address</Text>
            <View style={styles.readOnlyInput}>
              <Text style={styles.readOnlyText}>
                {user?.email ?? "No email available"}
              </Text>
            </View>
            <Text style={styles.helperText}>
              Your email is managed by your authentication account.
            </Text>

            <Text style={styles.label}>Full name</Text>
            <TextInput
              value={fullName}
              onChangeText={setFullName}
              placeholder="Enter your full name"
              placeholderTextColor="#98A2B3"
              style={styles.input}
            />

            <Text style={styles.label}>Phone number</Text>
            <TextInput
              value={phone}
              onChangeText={setPhone}
              placeholder="Enter your phone number"
              placeholderTextColor="#98A2B3"
              keyboardType="phone-pad"
              style={styles.input}
            />
          </View>

          <Pressable
            onPress={saveProfile}
            disabled={saving}
            style={[styles.saveButton, saving && styles.disabledButton]}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Check size={19} color="#FFFFFF" />
                <Text style={styles.saveText}>Save profile</Text>
              </>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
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
  title: { fontSize: 22, fontWeight: "800", color: "#101828" },
  subtitle: { fontSize: 13, color: "#667085", marginTop: 3 },
  profileCard: {
    alignItems: "center",
    backgroundColor: "#EFF6FF",
    borderRadius: 20,
    paddingVertical: 27,
    marginBottom: 22,
  },
  avatar: {
    width: 76,
    height: 76,
    borderRadius: 25,
    backgroundColor: "#DBEAFE",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 13,
  },
  profileName: { fontSize: 19, fontWeight: "800", color: "#101828" },
  email: { fontSize: 13, color: "#475467", marginTop: 5 },
  accountLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#2563EB",
    backgroundColor: "#DBEAFE",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginTop: 12,
  },
  formCard: {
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
    marginTop: 5,
    marginBottom: 18,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#344054",
    marginBottom: 8,
    marginTop: 15,
  },
  input: {
    height: 51,
    borderWidth: 1,
    borderColor: "#D0D5DD",
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 14,
    color: "#101828",
  },
  readOnlyInput: {
    height: 51,
    borderWidth: 1,
    borderColor: "#EAECF0",
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    paddingHorizontal: 14,
    justifyContent: "center",
  },
  readOnlyText: { fontSize: 14, color: "#667085" },
  helperText: { fontSize: 11, color: "#98A2B3", marginTop: 7 },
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
  disabledButton: { opacity: 0.65 },
  saveText: { fontSize: 15, fontWeight: "700", color: "#FFFFFF" },
  loadingText: { color: "#667085", marginTop: 12 },
});
