import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import type { Href } from "expo-router";
import { useAuthActions } from "@convex-dev/auth/react";
import { Ionicons } from "@expo/vector-icons";

type NavItem = {
  key: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconActive: keyof typeof Ionicons.glyphMap;
  href: string;
};

const NAV_ITEMS: NavItem[] = [
  { key: "dashboard", label: "Dashboard", icon: "grid-outline", iconActive: "grid", href: "/(owner)/dashboard" },
  { key: "riders", label: "Riders", icon: "bicycle-outline", iconActive: "bicycle", href: "/(owner)/riders" },
  { key: "new-trip", label: "New Dispatch", icon: "add-circle-outline", iconActive: "add-circle", href: "/(owner)/new-trip" },
  { key: "active-trips", label: "Active Trips", icon: "car-outline", iconActive: "car", href: "/(owner)/active-trips" },
  { key: "tracking", label: "Live Tracking", icon: "radio-outline", iconActive: "radio", href: "/(owner)/tracking" },
  { key: "customers", label: "Customers", icon: "people-outline", iconActive: "people", href: "/(owner)/customers" },
  { key: "payments", label: "Payments", icon: "wallet-outline", iconActive: "wallet", href: "/(owner)/payments" },
  { key: "reports", label: "Reports", icon: "bar-chart-outline", iconActive: "bar-chart", href: "/(owner)/reports" },
];

export default function OwnerSidebar({ active }: { active: string }) {
  const router = useRouter();
  const { signOut } = useAuthActions();

  return (
    <View style={styles.sidebar}>
      <View style={styles.brand}>
        <View style={styles.logoMark}>
          <Text style={styles.logoLetter}>N</Text>
        </View>
        <Text style={styles.brandText}>Nexus</Text>
      </View>

      <View style={styles.divider} />

      <View style={styles.nav}>
        {NAV_ITEMS.map((item) => {
          const isActive = active === item.key;
          return (
            <TouchableOpacity
              key={item.key}
              style={[styles.navItem, isActive && styles.navItemActive]}
              onPress={() => router.push(item.href as Href)}
            >
              <Ionicons
                name={isActive ? item.iconActive : item.icon}
                size={18}
                color={isActive ? "#FFFFFF" : "rgba(255,255,255,0.45)"}
              />
              <Text style={[styles.navLabel, isActive && styles.navLabelActive]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.bottom}>
        <View style={styles.divider} />
        <TouchableOpacity style={styles.signOutBtn} onPress={() => signOut()}>
          <Ionicons name="log-out-outline" size={16} color="rgba(255,255,255,0.35)" />
          <Text style={styles.signOutText}>Sign Out</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sidebar: {
    width: 224,
    backgroundColor: "#000000",
    paddingTop: 52,
    paddingBottom: 24,
    flexDirection: "column",
    borderRightWidth: 1,
    borderRightColor: "#1E1E1E",
  },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    marginBottom: 20,
    gap: 10,
  },
  logoMark: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  logoLetter: { fontSize: 16, fontWeight: "800", color: "#000000" },
  brandText: { color: "#FFFFFF", fontSize: 17, fontWeight: "700", letterSpacing: -0.3 },
  divider: { height: 1, backgroundColor: "#1E1E1E", marginHorizontal: 20, marginBottom: 8 },
  nav: { flex: 1, paddingTop: 8 },
  navItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 16,
    marginHorizontal: 8,
    borderRadius: 8,
    gap: 10,
    marginBottom: 2,
  },
  navItemActive: { backgroundColor: "rgba(255,255,255,0.1)" },
  navLabel: { color: "rgba(255,255,255,0.45)", fontSize: 13, fontWeight: "500" },
  navLabelActive: { color: "#FFFFFF", fontWeight: "600" },
  bottom: { marginTop: 8 },
  signOutBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 10,
    marginTop: 8,
  },
  signOutText: { color: "rgba(255,255,255,0.35)", fontSize: 13, fontWeight: "500" },
});
