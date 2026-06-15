import React, { useMemo, useState } from "react";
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
import EditProfileModal from "../../components/EditProfileModal";

function naira(n: number) {
  return `₦${n.toLocaleString("en")}`;
}

function statusConfig(status?: string) {
  if (status === "available") return { label: "Online", color: "#22C55E" };
  if (status === "busy") return { label: "On a trip", color: "#F59E0B" };
  return { label: "Offline", color: "#9CA3AF" };
}

function createStyles(t: Theme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bgSecondary },
    header: {
      backgroundColor: "#000000",
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 20,
      paddingTop: 52,
      paddingBottom: 16,
    },
    headerTitle: { color: "#FFFFFF", fontSize: 16, fontWeight: "900", letterSpacing: 1 },

    // Hero
    hero: { alignItems: "center", paddingTop: 26, paddingBottom: 20, backgroundColor: t.bg },
    avatarWrap: { position: "relative", marginBottom: 14 },
    avatar: {
      width: 86, height: 86, borderRadius: 24,
      backgroundColor: t.text,
      alignItems: "center", justifyContent: "center",
    },
    avatarText: { fontSize: 34, fontWeight: "800", color: t.bg },
    editBtn: {
      position: "absolute", bottom: -4, right: -4,
      width: 30, height: 30, borderRadius: 15,
      backgroundColor: "#2563EB",
      alignItems: "center", justifyContent: "center",
      borderWidth: 2, borderColor: t.bg,
    },
    name: { fontSize: 22, fontWeight: "800", color: t.text, letterSpacing: -0.3 },
    roleText: { fontSize: 13, color: t.textSecondary, marginTop: 3 },
    ratingPill: {
      flexDirection: "row", alignItems: "center", gap: 5,
      backgroundColor: t.bgTertiary, borderRadius: 100,
      paddingHorizontal: 12, paddingVertical: 6, marginTop: 12,
    },
    ratingText: { fontSize: 13, fontWeight: "700", color: t.text },
    ratingSub: { fontSize: 13, color: t.textSecondary },

    // Earnings stat cards
    statsRow: { flexDirection: "row", gap: 10, paddingHorizontal: 16, marginTop: 16 },
    statCard: {
      flex: 1, backgroundColor: t.surface, borderRadius: 14, padding: 14,
      borderWidth: 1, borderColor: t.border,
    },
    statLabel: { fontSize: 10, fontWeight: "800", color: t.textSecondary, letterSpacing: 0.7, marginBottom: 8 },
    statValue: { fontSize: 18, fontWeight: "800", color: t.text },

    // Sections
    sectionTitle: {
      fontSize: 11, fontWeight: "800", color: t.textSecondary, letterSpacing: 0.7,
      marginTop: 22, marginBottom: 8, marginHorizontal: 20,
    },
    section: {
      backgroundColor: t.surface,
      borderRadius: 16,
      marginHorizontal: 16,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: t.border,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 15,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
      gap: 12,
    },
    rowLast: { borderBottomWidth: 0 },
    rowIcon: {
      width: 32, height: 32, borderRadius: 9,
      backgroundColor: t.bgTertiary,
      alignItems: "center", justifyContent: "center",
    },
    rowLabel: { flexShrink: 0, fontSize: 14, color: t.text, fontWeight: "500" },
    // Right side fills remaining space and right-aligns; long values truncate.
    valueGroup: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 6, minWidth: 0 },
    rowValue: { flexShrink: 1, fontSize: 14, color: t.textSecondary, textAlign: "right" },
    statusDot: { width: 8, height: 8, borderRadius: 4 },

    signOutBtn: {
      marginHorizontal: 16,
      marginTop: 22,
      borderRadius: 14,
      paddingVertical: 15,
      alignItems: "center",
      borderWidth: 1,
      borderColor: t.dangerLight,
      backgroundColor: t.surface,
      flexDirection: "row",
      justifyContent: "center",
      gap: 8,
    },
    signOutText: { color: t.danger, fontWeight: "700", fontSize: 15 },
  });
}

export default function RiderProfile() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const [editOpen, setEditOpen] = useState(false);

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

  const status = statusConfig(rider?.status);
  const vehicle = rider?.vehicleType
    ? rider.vehicleType.charAt(0).toUpperCase() + rider.vehicleType.slice(1)
    : "—";

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 60 }}>
      <View style={styles.header}>
        <Ionicons name="bus-outline" size={18} color="#FFFFFF" />
        <Text style={styles.headerTitle}>VELO</Text>
      </View>

      {/* Hero */}
      <View style={styles.hero}>
        <View style={styles.avatarWrap}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{profile?.name?.charAt(0)?.toUpperCase() ?? "R"}</Text>
          </View>
          <TouchableOpacity style={styles.editBtn} onPress={() => setEditOpen(true)}>
            <Ionicons name="pencil" size={13} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
        <Text style={styles.name}>{profile?.name ?? ""}</Text>
        <Text style={styles.roleText}>Dispatch Rider</Text>
        <View style={styles.ratingPill}>
          <Ionicons name="star" size={13} color="#F59E0B" />
          <Text style={styles.ratingText}>{(rider?.rating ?? 5).toFixed(1)}</Text>
          <Text style={styles.ratingSub}>· {rider?.totalDeliveries ?? 0} deliveries</Text>
        </View>
      </View>

      {/* Earnings — real values from settled payments */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>TOTAL EARNED</Text>
          <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
            {naira(earnings?.totalEarned ?? 0)}
          </Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>THIS MONTH</Text>
          <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
            {naira(earnings?.thisMonthEarned ?? 0)}
          </Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>PAYMENTS</Text>
          <Text style={styles.statValue}>{earnings?.paymentCount ?? 0}</Text>
        </View>
      </View>

      {/* Rider details */}
      <Text style={styles.sectionTitle}>RIDER DETAILS</Text>
      <View style={styles.section}>
        <View style={styles.row}>
          <View style={styles.rowIcon}>
            <Ionicons name="call-outline" size={15} color={t.textSecondary} />
          </View>
          <Text style={styles.rowLabel}>Phone</Text>
          <View style={styles.valueGroup}>
            <Text style={styles.rowValue} numberOfLines={1}>{profile?.phone ?? "—"}</Text>
          </View>
        </View>
        <View style={styles.row}>
          <View style={styles.rowIcon}>
            <Ionicons name="bicycle-outline" size={15} color={t.textSecondary} />
          </View>
          <Text style={styles.rowLabel}>Vehicle</Text>
          <View style={styles.valueGroup}>
            <Text style={styles.rowValue} numberOfLines={1}>{vehicle}</Text>
          </View>
        </View>
        <View style={styles.row}>
          <View style={styles.rowIcon}>
            <Ionicons name="card-outline" size={15} color={t.textSecondary} />
          </View>
          <Text style={styles.rowLabel}>License Plate</Text>
          <View style={styles.valueGroup}>
            <Text style={styles.rowValue} numberOfLines={1}>{rider?.licensePlate ?? "—"}</Text>
          </View>
        </View>
        <View style={[styles.row, styles.rowLast]}>
          <View style={styles.rowIcon}>
            <Ionicons name="radio-button-on-outline" size={15} color={t.textSecondary} />
          </View>
          <Text style={styles.rowLabel}>Status</Text>
          <View style={styles.valueGroup}>
            <View style={[styles.statusDot, { backgroundColor: status.color }]} />
            <Text style={styles.rowValue} numberOfLines={1}>{status.label}</Text>
          </View>
        </View>
      </View>

      {/* Account */}
      <Text style={styles.sectionTitle}>ACCOUNT</Text>
      <View style={styles.section}>
        <TouchableOpacity style={styles.row} onPress={() => router.push("/(rider)/payout")}>
          <View style={styles.rowIcon}>
            <Ionicons name="wallet-outline" size={15} color={t.textSecondary} />
          </View>
          <Text style={styles.rowLabel}>Payout Account</Text>
          <View style={styles.valueGroup}>
            <Text style={styles.rowValue} numberOfLines={1}>{rider?.recipientCode ? rider?.bankName ?? "Set up" : "Not set"}</Text>
            <Ionicons name="chevron-forward" size={16} color={t.textTertiary} />
          </View>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.row, styles.rowLast]} onPress={() => setEditOpen(true)}>
          <View style={styles.rowIcon}>
            <Ionicons name="person-outline" size={15} color={t.textSecondary} />
          </View>
          <Text style={styles.rowLabel}>Edit Profile</Text>
          <View style={styles.valueGroup}>
            <Ionicons name="chevron-forward" size={16} color={t.textTertiary} />
          </View>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.signOutBtn} onPress={handleLogout}>
        <Ionicons name="log-out-outline" size={18} color={t.danger} />
        <Text style={styles.signOutText}>Sign Out</Text>
      </TouchableOpacity>

      <EditProfileModal
        visible={editOpen}
        onClose={() => setEditOpen(false)}
        initialName={profile?.name ?? ""}
        initialPhone={profile?.phone ?? ""}
      />
    </ScrollView>
  );
}
