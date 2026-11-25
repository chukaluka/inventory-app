import { useEffect, useState } from "react";
import { ActivityIndicator, Text, Pressable, StyleSheet } from "react-native";
import { Redirect } from "expo-router";

import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth-context";
import Screen from "@/components/screen";

export default function Index() {
  const { user, loading: authLoading } = useAuth();

  const [checking, setChecking] = useState(true);
  const [hasBusiness, setHasBusiness] = useState(false);
  const [error, setError] = useState("");

  async function checkBusiness() {
    if (!user) {
      setChecking(false);
      return;
    }

    setChecking(true);
    setError("");

    const { data, error } = await supabase
      .from("business_members")
      .select("business_id")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle();

    if (error) {
      setError(error.message);
      setChecking(false);
      return;
    }

    setHasBusiness(!!data);
    setChecking(false);
  }

  useEffect(() => {
    if (!authLoading) {
      checkBusiness();
    }
  }, [authLoading, user?.id]);

  if (authLoading || checking) {
    return (
      <Screen centered>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.loadingText}>Checking your business...</Text>
      </Screen>
    );
  }

  if (!user) {
    return <Redirect href="/login" />;
  }

  if (error) {
    return (
      <Screen centered>
        <Text style={styles.errorText}>{error}</Text>

        <Pressable onPress={checkBusiness} style={styles.button}>
          <Text style={styles.buttonText}>Try again</Text>
        </Pressable>
      </Screen>
    );
  }

  if (!hasBusiness) {
    return <Redirect href="/create-business" />;
  }

  return <Redirect href="/(tabs)" />;
}

const styles = StyleSheet.create({
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: "#6B7280",
  },
  errorText: {
    marginBottom: 16,
    textAlign: "center",
    color: "#DC2626",
    fontSize: 14,
  },
  button: {
    backgroundColor: "#2563EB",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  buttonText: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
});
