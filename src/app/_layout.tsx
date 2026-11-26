import { Stack } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AuthProvider } from "@/lib/auth-context";
import { BusinessProvider } from "@/lib/business-context";

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <BusinessProvider>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="login" />
            <Stack.Screen name="register" />
            <Stack.Screen name="create-business" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="accept-invitation" />
            <Stack.Screen name="business-settings" />
            <Stack.Screen name="account" />
            <Stack.Screen name="categories" />
            <Stack.Screen name="reports" />
            <Stack.Screen name="suppliers" />
            <Stack.Screen name="customers" />
            <Stack.Screen name="purchases" />
            <Stack.Screen name="sales" />
            <Stack.Screen name="credit" />
            <Stack.Screen name="stock-adjustments" />
            <Stack.Screen name="product/[id]" />
          </Stack>
        </BusinessProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
