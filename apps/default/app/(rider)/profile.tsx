import React, { useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useAuthActions } from "@convex-dev/auth/react";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTheme, type Theme } from "../../lib/theme";
import { useConfirm } from "../../lib/confirm";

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
    name: { fontSize: 20, fontWeight: "800", color: t.text, marginBottom: 10 },
    starsRow: { flexDirection: "row", alignItems: "center", gap: 2, marginBottom: 6 },
    star: { fontSize: 16, color: t.border },
    starFilled: { color: "#D97706" },
    ratingText: { fontSize: 13, color: t.textSecondary, marginLeft: 6 },
    deliveriesText: { fontSize: 13, color: t.textSecondary },
    earningsCard: {
      backgroundColor: t.surface,
      marginHorizontal: 16,
      marginBottom: 16,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: t.border,
      overflow: "hidden",
    },
    earningsHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
    },
    earningsTitle: { fontSize: 14, fontWeight: "700", color: t.text },
    earningsGrid: { flexDirection: "row" },
    earningsStat: {
      flex: 1,
      alignItems: "center",
      paddingVertical: 16,
      paddingHorizontal: 12,
    },
    earningsStatDivider: { width: 1, backgroundColor: t.border, marginVertical: 12 },
    earningsStatValue: { fontSize: 20, fontWeight: "800", color: t.text },
    earningsStatLabel: { fontSize: 11, color: t.textSecondary, marginTop: 3, fontWeight: "500" },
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
    rowValue: { fontSize: 14, color: t.textSecondary, fontWeight: "400" },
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

export default function RiderProfile() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);

  const profile = useQuery(api.userProfiles.getMyProfile);
  const rider = useQuery(api.riders.getMyRider);
  const earnings = useQuery(api.payments.getEarningsByRider);
  const { signOut } = useAuthActions();
  const router = useRouter();
  const confirm = useConfirm();

  async function handleLogout() {
    const ok = await confirm({
      title: "Sign Out?",
      message: "You'll need to sign in again to go back online.",
      confirmText: "Sign Out",
      destructive: true,
      icon: "log-out-outline",
    });
    if (!ok) return;
    try { await signOut(); } catch { /* ignore */ }
    finally { router.replace("/auth"); }
  }

  const stars = Math.round(rider?.rating ?? 5);

  const infoRows = [
    { label: "Phone", value: profile?.phone ?? "—", icon: "call-outline" as const },
    { label: "Vehicle", value: rider?.vehicleType ?? "—", icon: "bicycle-outline" as const },
    { label: "License Plate", value: rider?.licensePlate ?? "—", icon: "card-outline" as const },
    { label: "Status", value: rider?.status ?? "—", icon: "radio-button-on-outline" as const },
  ];

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 60 }}>
      <View style={styles.header}>
        <Text style={styles.title}>Profile</Text>
      </View>

      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{profile?.name?.charAt(0)?.toUpperCase() ?? "R"}</Text>
        </View>
        <Text style={styles.name}>{profile?.name ?? ""}</Text>
        <View style={styles.starsRow}>
          {[1, 2, 3, 4, 5].map((i) => (
            <Text key={i} style={[styles.star, i <= stars && styles.starFilled]}>★</Text>
          ))}
          <Text style={styles.ratingText}>{rider?.rating?.toFixed(1)}</Text>
        </View>
        <Text style={styles.deliveriesText}>{rider?.totalDeliveries ?? 0} total deliveries</Text>
      </View>

      {earnings && (
        <View style={styles.earningsCard}>
          <View style={styles.earningsHeader}>
            <Ionicons name="wallet-outline" size={16} color={t.textSecondary} />
            <Text style={styles.earningsTitle}>My Earnings</Text>
          </View>
          <View style={styles.earningsGrid}>
            <View style={styles.earningsStat}>
              <Text style={styles.earningsStatValue}>
                ₦{earnings.totalEarned.toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </Text>
              <Text style={styles.earningsStatLabel}>Total Earned</Text>
            </View>
            <View style={styles.earningsStatDivider} />
            <View style={styles.earningsStat}>
              <Text style={styles.earningsStatValue}>
                ₦{earnings.thisMonthEarned.toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </Text>
              <Text style={styles.earningsStatLabel}>This Month</Text>
            </View>
            <View style={styles.earningsStatDivider} />
            <View style={styles.earningsStat}>
              <Text style={styles.earningsStatValue}>{earnings.paymentCount}</Text>
              <Text style={styles.earningsStatLabel}>Payments</Text>
            </View>
          </View>
        </View>
      )}

      <View style={styles.section}>
        {infoRows.map((row, i) => (
          <View key={row.label} style={[styles.row, i === infoRows.length - 1 && styles.rowLast]}>
            <View style={styles.rowLabelWrap}>
              <View style={styles.rowIcon}>
                <Ionicons name={row.icon} size={15} color={t.textSecondary} />
              </View>
              <Text style={styles.rowLabel}>{row.label}</Text>
            </View>
            <Text style={styles.rowValue}>{row.value}</Text>
          </View>
        ))}
      </View>

      {/* Payout account */}
      <View style={styles.section}>
        <TouchableOpacity style={[styles.row, styles.rowLast]} onPress={() => router.push("/(rider)/payout")}>
          <View style={styles.rowLabelWrap}>
            <View style={styles.rowIcon}>
              <Ionicons name="card-outline" size={15} color={t.textSecondary} />
            </View>
            <Text style={styles.rowLabel}>Payout Account</Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Text style={styles.rowValue}>{rider?.recipientCode ? "Set up" : "Not set"}</Text>
            <Ionicons name="chevron-forward" size={16} color={t.textTertiary} />
          </View>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.signOutBtn} onPress={handleLogout}>
        <Ionicons name="log-out-outline" size={18} color={t.text} />
        <Text style={styles.signOutText}>Sign Out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}
