import { ScrollView, StyleSheet, Text, Pressable, View } from "react-native";
import { router } from "expo-router";
import {
  Users,
  Settings,
  ChevronRight,
  Store,
  ShieldCheck,
  UserRound,
  BarChart3,
  Truck,
  RefreshCw,
} from "lucide-react-native";
import Screen from "@/components/screen";
import { useBusiness } from "@/lib/business-context";

const menuItems = [
  { title: "Reports", description: "Review sales, stock and credit performance", icon: BarChart3, route: "/reports" },
  { title: "Suppliers", description: "Manage your suppliers", icon: Truck, route: "/suppliers" },
  { title: "Customers", description: "Manage customer details", icon: Users, route: "/customers" },
  { title: "Purchases", description: "Receive stock and view purchase history", icon: Store, route: "/purchases" },
  { title: "Stock adjustments", description: "Correct stock and review movement history", icon: RefreshCw, route: "/stock-adjustments" },
  {
    title: "Staff management",
    description: "Manage your team and invitations",
    icon: Users,
    route: "/staff",
  },
  {
    title: "Join a business",
    description: "Accept an invitation using your invitation code",
    icon: Users,
    route: "/accept-invitation",
  },
  {
    title: "Categories",
    description: "Organise your products into groups",
    icon: Store,
    route: "/categories",
  },
  {
    title: "Business settings",
    description: "Update your business information and currency",
    icon: Settings,
    route: "/business-settings",
  },
  {
    title: "My account",
    description: "Update your name and phone number",
    icon: UserRound,
    route: "/account",
  },
];

export default function MoreScreen() {
  const { activeBusiness, role } = useBusiness();

  return (
    <Screen>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <Text style={styles.heading}>More</Text>
        <Text style={styles.subtitle}>Manage your business and account</Text>

        <View style={styles.businessCard}>
          <View style={styles.businessIcon}>
            <Store size={23} color="#2563EB" />
          </View>

          <View style={{ flex: 1 }}>
            <Text style={styles.businessName}>
              {activeBusiness?.name ?? "No business selected"}
            </Text>
            <Text style={styles.businessRole}>
              {role ? role.charAt(0).toUpperCase() + role.slice(1) : "No role"}
              {" · "}
              {activeBusiness?.base_currency ?? ""}
            </Text>
          </View>

          <ShieldCheck size={21} color="#2563EB" />
        </View>

        <Text style={styles.sectionTitle}>BUSINESS MANAGEMENT</Text>

        <View style={styles.menuCard}>
          {menuItems.map((item, index) => {
            const Icon = item.icon;

            return (
              <Pressable
                key={item.title}
                style={[
                  styles.menuItem,
                  index !== menuItems.length - 1 && styles.menuBorder,
                ]}
                onPress={() => router.push(item.route as any)}
              >
                <View style={styles.menuIcon}>
                  <Icon size={20} color="#475569" />
                </View>

                <View style={styles.menuText}>
                  <Text style={styles.menuTitle}>{item.title}</Text>
                  <Text style={styles.menuDescription}>{item.description}</Text>
                </View>

                <ChevronRight size={19} color="#94A3B8" />
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.footer}>
          Inventory App · Business management made simple
        </Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: 18,
    paddingBottom: 35,
  },
  heading: {
    fontSize: 27,
    fontWeight: "800",
    color: "#172033",
  },
  subtitle: {
    fontSize: 13,
    color: "#64748B",
    marginTop: 5,
    marginBottom: 23,
  },
  businessCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: 30,
  },
  businessIcon: {
    width: 47,
    height: 47,
    borderRadius: 15,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
  },
  businessName: {
    fontSize: 15,
    fontWeight: "700",
    color: "#172033",
  },
  businessRole: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 5,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "700",
    color: "#94A3B8",
    letterSpacing: 1,
    marginBottom: 12,
  },
  menuCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    paddingHorizontal: 15,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 17,
  },
  menuBorder: {
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  menuIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
  },
  menuText: {
    flex: 1,
  },
  menuTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#172033",
  },
  menuDescription: {
    fontSize: 11,
    color: "#94A3B8",
    marginTop: 4,
  },
  footer: {
    textAlign: "center",
    color: "#94A3B8",
    fontSize: 11,
    marginTop: 30,
  },
});
