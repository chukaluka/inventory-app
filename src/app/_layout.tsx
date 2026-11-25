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
          </Stack>
        </BusinessProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
