import React, { useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, type Theme } from "../../lib/theme";

type DetailType = "personal" | "business" | "security" | "support";

const TITLES: Record<DetailType, string> = {
  personal:  "Personal Details",
  business:  "Business Settings",
  security:  "Security",
  support:   "Support",
};

function createStyles(t: Theme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bgSecondary },
    // Header
    header: {
      backgroundColor: "#000000",
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 16, paddingTop: 52, paddingBottom: 16, gap: 12,
    },
    backBtn: {
      width: 36, height: 36, borderRadius: 18,
      backgroundColor: "rgba(255,255,255,0.12)",
      alignItems: "center", justifyContent: "center",
    },
    headerTitle: { color: "#FFFFFF", fontSize: 17, fontWeight: "700", flex: 1 },
    // Content
    section: { margin: 16, marginBottom: 0 },
    sectionTitle: {
      fontSize: 11, fontWeight: "700", color: t.textSecondary,
      letterSpacing: 0.7, marginBottom: 8, marginLeft: 4,
    },
    card: {
      backgroundColor: t.surface, borderRadius: 16,
      borderWidth: 1, borderColor: t.border,
      overflow: "hidden", marginBottom: 16,
    },
    row: {
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 16, paddingVertical: 16,
      borderBottomWidth: 1, borderBottomColor: t.border,
      gap: 14,
    },
    rowLast: { borderBottomWidth: 0 },
    rowIconBox: {
      width: 34, height: 34, borderRadius: 10,
      backgroundColor: t.bgTertiary,
      alignItems: "center", justifyContent: "center",
    },
    rowContent: { flex: 1 },
    rowLabel: { fontSize: 12, color: t.textSecondary, marginBottom: 2 },
    rowValue: { fontSize: 15, fontWeight: "600", color: t.text },
    rowValueMuted: { fontSize: 15, color: t.textSecondary },
    rowChevron: { marginLeft: "auto" },
    // Stat cards
    statGrid: { flexDirection: "row", gap: 12, marginBottom: 16 },
    statCard: {
      flex: 1, backgroundColor: t.surface,
      borderRadius: 14, padding: 16,
      borderWidth: 1, borderColor: t.border,
    },
    statLabel: { fontSize: 10, fontWeight: "700", color: t.textSecondary, letterSpacing: 0.7, marginBottom: 6 },
    statValue: { fontSize: 22, fontWeight: "800", color: t.text },
    // Info box
    infoBox: {
      backgroundColor: t.accentLight, borderRadius: 12,
      padding: 14, margin: 16, marginTop: 0,
      flexDirection: "row", gap: 10,
    },
    infoText: { fontSize: 13, color: t.accentText, flex: 1, lineHeight: 19, fontWeight: "500" },
    // Action row (for support links)
    actionRow: {
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 16, paddingVertical: 16,
      borderBottomWidth: 1, borderBottomColor: t.border,
      gap: 14,
    },
  });
}

export default function ProfileDetailScreen() {
  const { type } = useLocalSearchParams<{ type: DetailType }>();
  const router = useRouter();
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);

  const profile  = useQuery(api.userProfiles.getMyProfile);
  const riders   = useQuery(api.riders.listAll) ?? [];
  const payments = useQuery(api.payments.getSummaryByOwner);

  const detailType: DetailType = (type as DetailType) ?? "personal";
  const title = TITLES[detailType] ?? "Details";

  function renderContent() {
    switch (detailType) {
      case "personal":
        return (
          <>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>ACCOUNT INFO</Text>
              <View style={styles.card}>
                {[
                  { label: "Full Name", value: profile?.name ?? "—", icon: "person-outline" as const },
                  { label: "Phone Number", value: profile?.phone ?? "Not set", icon: "call-outline" as const },
                  { label: "Role", value: "Business Owner", icon: "briefcase-outline" as const },
                  { label: "Member Since", value: profile?._creationTime
                      ? new Date(profile._creationTime).getFullYear().toString()
                      : "—", icon: "calendar-outline" as const },
                ].map((row, i, arr) => (
                  <View key={row.label} style={[styles.row, i === arr.length - 1 && styles.rowLast]}>
                    <View style={styles.rowIconBox}>
                      <Ionicons name={row.icon} size={16} color={t.textSecondary} />
                    </View>
                    <View style={styles.rowContent}>
                      <Text style={styles.rowLabel}>{row.label}</Text>
                      <Text style={styles.rowValue}>{row.value}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>
            <View style={styles.infoBox}>
              <Ionicons name="information-circle-outline" size={16} color={t.accentText} />
              <Text style={styles.infoText}>
                To update your name or phone number, contact support. Profile edits will be available in the next update.
              </Text>
            </View>
          </>
        );

      case "business":
        return (
          <>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>FLEET OVERVIEW</Text>
              <View style={styles.statGrid}>
                <View style={styles.statCard}>
                  <Text style={styles.statLabel}>TOTAL RIDERS</Text>
                  <Text style={styles.statValue}>{riders.length}</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statLabel}>ACTIVE</Text>
                  <Text style={styles.statValue}>{riders.filter((r) => r.isActive).length}</Text>
                </View>
              </View>
            </View>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>PAYMENT SUMMARY</Text>
              <View style={styles.statGrid}>
                <View style={styles.statCard}>
                  <Text style={styles.statLabel}>TOTAL PAID</Text>
                  <Text style={[styles.statValue, { fontSize: 18 }]}>
                    ₦{(payments?.totalPaid ?? 0).toLocaleString("en", { minimumFractionDigits: 0 })}
                  </Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statLabel}>PAYMENTS</Text>
                  <Text style={styles.statValue}>{payments?.paidCount ?? 0}</Text>
                </View>
              </View>
            </View>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>VEHICLE BREAKDOWN</Text>
              <View style={styles.card}>
                {(["bike", "scooter", "car", "van"] as const).map((v, i, arr) => {
                  const count = riders.filter((r) => r.vehicleType === v && r.isActive).length;
                  const icons = { bike: "bicycle-outline", scooter: "bicycle-outline", car: "car-outline", van: "bus-outline" } as const;
                  return (
                    <View key={v} style={[styles.row, i === arr.length - 1 && styles.rowLast]}>
                      <View style={styles.rowIconBox}>
                        <Ionicons name={icons[v]} size={16} color={t.textSecondary} />
                      </View>
                      <Text style={[styles.rowContent, { fontSize: 14, fontWeight: "500", color: t.text }]}>
                        {v.charAt(0).toUpperCase() + v.slice(1)}
                      </Text>
                      <Text style={styles.rowValueMuted}>{count} active</Text>
                    </View>
                  );
                })}
              </View>
            </View>
          </>
        );

      case "security":
        return (
          <>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>ACCOUNT SECURITY</Text>
              <View style={styles.card}>
                {[
                  { label: "Password", value: "••••••••", icon: "lock-closed-outline" as const },
                  { label: "Two-Factor Auth", value: "Recommended", icon: "phone-portrait-outline" as const },
                  { label: "Active Sessions", value: "1 device", icon: "desktop-outline" as const },
                  { label: "Session Timeout", value: "30 days", icon: "time-outline" as const },
                ].map((row, i, arr) => (
                  <View key={row.label} style={[styles.row, i === arr.length - 1 && styles.rowLast]}>
                    <View style={styles.rowIconBox}>
                      <Ionicons name={row.icon} size={16} color={t.textSecondary} />
                    </View>
                    <View style={styles.rowContent}>
                      <Text style={styles.rowLabel}>{row.label}</Text>
                      <Text style={styles.rowValue}>{row.value}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={14} color={t.textTertiary} />
                  </View>
                ))}
              </View>
            </View>
            <View style={styles.infoBox}>
              <Ionicons name="shield-checkmark-outline" size={16} color={t.accentText} />
              <Text style={styles.infoText}>
                Your account is protected. Use a strong password and never share your invite codes.
              </Text>
            </View>
          </>
        );

      case "support":
        return (
          <>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>GET HELP</Text>
              <View style={styles.card}>
                {[
                  { label: "Email Support", value: "support@velo.app", icon: "mail-outline" as const, onPress: () => Linking.openURL("mailto:support@velo.app") },
                  { label: "Live Chat", value: "Available 9am – 5pm WAT", icon: "chatbubble-outline" as const, onPress: undefined },
                  { label: "Documentation", value: "docs.velo.app", icon: "document-text-outline" as const, onPress: undefined },
                  { label: "Report a Bug", value: "help us improve", icon: "bug-outline" as const, onPress: undefined },
                ].map((row, i, arr) => (
                  <TouchableOpacity
                    key={row.label}
                    style={[styles.row, i === arr.length - 1 && styles.rowLast]}
                    onPress={row.onPress}
                    activeOpacity={row.onPress ? 0.6 : 1}
                  >
                    <View style={styles.rowIconBox}>
                      <Ionicons name={row.icon} size={16} color={t.textSecondary} />
                    </View>
                    <View style={styles.rowContent}>
                      <Text style={styles.rowLabel}>{row.label}</Text>
                      <Text style={styles.rowValue}>{row.value}</Text>
                    </View>
                    {row.onPress && <Ionicons name="chevron-forward" size={14} color={t.textTertiary} />}
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>APP INFO</Text>
              <View style={styles.card}>
                {[
                  { label: "Version", value: "Velo v1.0.0", icon: "information-circle-outline" as const },
                  { label: "Build", value: "Production", icon: "construct-outline" as const },
                ].map((row, i, arr) => (
                  <View key={row.label} style={[styles.row, i === arr.length - 1 && styles.rowLast]}>
                    <View style={styles.rowIconBox}>
                      <Ionicons name={row.icon} size={16} color={t.textSecondary} />
                    </View>
                    <View style={styles.rowContent}>
                      <Text style={styles.rowLabel}>{row.label}</Text>
                      <Text style={styles.rowValue}>{row.value}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          </>
        );

      default:
        return null;
    }
  }

  return (
    <View style={styles.container}>
      {/* Header with back button */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.replace("/(owner)/profile")}>
          <Ionicons name="chevron-back" size={18} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{title}</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingVertical: 16, paddingBottom: 40 }}>
        {renderContent()}
      </ScrollView>
    </View>
  );
}
