import React, { useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from "react-native";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useAuthActions } from "@convex-dev/auth/react";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, type Theme } from "../../lib/theme";

function createStyles(t: Theme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bgSecondary },
    header: {
      backgroundColor: "#000000",
      paddingHorizontal: 20,
      paddingTop: 52,
      paddingBottom: 20,
    },
    title: { color: "#FFFFFF", fontSize: 20, fontWeight: "700" },
    profileCard: {
      backgroundColor: t.surface,
      margin: 16,
      borderRadius: 20,
      padding: 28,
      alignItems: "center",
      borderWidth: 1,
      borderColor: t.border,
    },
    avatar: {
      width: 76,
      height: 76,
      borderRadius: 38,
      backgroundColor: t.text,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 14,
    },
    avatarText: { fontSize: 30, fontWeight: "800", color: t.bg },
    name: { fontSize: 20, fontWeight: "800", color: t.text, marginBottom: 6 },
    tripCount: { fontSize: 13, color: t.textSecondary },
    section: {
      backgroundColor: t.surface,
      borderRadius: 16,
      marginHorizontal: 16,
      marginBottom: 16,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: t.border,
    },
    row: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 15,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
    },
    rowLast: { borderBottomWidth: 0 },
    rowLabelWrap: { flexDirection: "row", alignItems: "center", gap: 10 },
    rowIcon: {
      width: 30,
      height: 30,
      borderRadius: 8,
      backgroundColor: t.bgTertiary,
      alignItems: "center",
      justifyContent: "center",
    },
    rowLabel: { fontSize: 14, color: t.text, fontWeight: "500" },
    rowValue: { fontSize: 14, color: t.textSecondary, maxWidth: 170, textAlign: "right" },
    signOutBtn: {
      marginHorizontal: 16,
      borderRadius: 14,
      paddingVertical: 15,
      alignItems: "center",
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surface,
      flexDirection: "row",
      justifyContent: "center",
      gap: 8,
    },
    signOutText: { color: t.text, fontWeight: "600", fontSize: 15 },
  });
}

export default function CustomerProfile() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);

  const profile = useQuery(api.userProfiles.getMyProfile);
  const customer = useQuery(api.customers.getMyCustomer);
  const { signOut } = useAuthActions();

  const rows = [
    { label: "Phone", value: profile?.phone ?? "—", icon: "call-outline" as const },
    { label: "Default Address", value: customer?.defaultAddress ?? "Not set", icon: "location-outline" as const },
    { label: "Saved Addresses", value: String(customer?.savedAddresses?.length ?? 0), icon: "bookmark-outline" as const },
  ];

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 60 }}>
      <View style={styles.header}>
        <Text style={styles.title}>Profile</Text>
      </View>
      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{profile?.name?.charAt(0)?.toUpperCase() ?? "C"}</Text>
        </View>
        <Text style={styles.name}>{profile?.name ?? ""}</Text>
        <Text style={styles.tripCount}>{customer?.totalTrips ?? 0} orders placed</Text>
      </View>

      <View style={styles.section}>
        {rows.map((row, i) => (
          <View key={row.label} style={[styles.row, i === rows.length - 1 && styles.rowLast]}>
            <View style={styles.rowLabelWrap}>
              <View style={styles.rowIcon}>
                <Ionicons name={row.icon} size={15} color={t.textSecondary} />
              </View>
              <Text style={styles.rowLabel}>{row.label}</Text>
            </View>
            <Text style={styles.rowValue} numberOfLines={1}>{row.value}</Text>
          </View>
        ))}
      </View>

      <TouchableOpacity style={styles.signOutBtn} onPress={() => signOut()}>
        <Ionicons name="log-out-outline" size={18} color={t.text} />
        <Text style={styles.signOutText}>Sign Out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}
