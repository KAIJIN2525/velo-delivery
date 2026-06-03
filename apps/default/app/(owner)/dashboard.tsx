import React, { useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  useWindowDimensions,
} from "react-native";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Ionicons } from "@expo/vector-icons";
import OwnerSidebar from "../../components/OwnerSidebar";
import { useTheme, statusBadge, type Theme } from "../../lib/theme";

function createStyles(t: Theme) {
  return StyleSheet.create({
    container: { flex: 1, flexDirection: "row", backgroundColor: t.bg },
    main: { flex: 1, backgroundColor: t.bgSecondary },
    header: {
      backgroundColor: t.bg,
      paddingHorizontal: 24,
      paddingTop: 52,
      paddingBottom: 20,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
    },
    pageTitle: { fontSize: 22, fontWeight: "800", color: t.text, letterSpacing: -0.5 },
    pageSubtitle: { fontSize: 13, color: t.textSecondary, marginTop: 3 },
    content: { padding: 20 },
    statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginBottom: 20 },
    statCard: {
      flex: 1,
      minWidth: 130,
      backgroundColor: t.surface,
      borderRadius: 16,
      padding: 16,
      borderWidth: 1,
      borderColor: t.border,
    },
    statIconBox: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: t.bgTertiary,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 12,
    },
    statValue: { fontSize: 26, fontWeight: "800", color: t.text, letterSpacing: -0.5 },
    statLabel: { fontSize: 12, color: t.textSecondary, marginTop: 3, fontWeight: "500" },
    section: {
      backgroundColor: t.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: t.border,
      marginBottom: 16,
      overflow: "hidden",
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
    },
    sectionTitle: { fontSize: 14, fontWeight: "700", color: t.text },
    sectionCount: { fontSize: 12, color: t.textSecondary, fontWeight: "500" },
    activityItem: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 13,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
      gap: 12,
    },
    statusDot: { width: 8, height: 8, borderRadius: 4 },
    activityTitle: { fontSize: 13, color: t.text, fontWeight: "500" },
    activitySub: { fontSize: 12, color: t.textSecondary, marginTop: 2 },
    statusBadge: {
      borderRadius: 100,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    statusBadgeText: { fontSize: 11, fontWeight: "700" },
    riderRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
      gap: 12,
    },
    avatarCircle: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: t.bgTertiary,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarText: { fontSize: 13, fontWeight: "700", color: t.text },
    riderName: { flex: 1, fontSize: 13, color: t.text, fontWeight: "500" },
    riderVehicle: { fontSize: 12, color: t.textSecondary, marginRight: 8 },
    riderStatus: { fontSize: 11, fontWeight: "700" },
    emptyState: { alignItems: "center", paddingVertical: 36 },
    emptyText: { color: t.textTertiary, fontSize: 14 },
  });
}

const STAT_ICONS = [
  { name: "bicycle-outline" as const, color: "#2563EB" },
  { name: "navigate-outline" as const, color: "#16A34A" },
  { name: "checkmark-circle-outline" as const, color: "#16A34A" },
  { name: "time-outline" as const, color: "#D97706" },
];

export default function OwnerDashboard() {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);

  const riders = useQuery(api.riders.listAll) ?? [];
  const allTrips = useQuery(api.trips.listAll) ?? [];

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayTs = today.getTime();

  const todayTrips = allTrips.filter((t: Record<string, unknown>) => (t._creationTime as number) >= todayTs);
  const completed = todayTrips.filter((t: Record<string, unknown>) => t.status === "delivered");
  const activeRiders = riders.filter((r) => r.status !== "offline" && r.isActive);
  const pendingTrips = todayTrips.filter((t: Record<string, unknown>) => t.status === "pending");

  const recentActivity = [...allTrips]
    .sort((a: Record<string, unknown>, b: Record<string, unknown>) => (b._creationTime as number) - (a._creationTime as number))
    .slice(0, 15);

  const stats = [
    { label: "Active Riders", value: activeRiders.length, iconIdx: 0 },
    { label: "Today's Trips", value: todayTrips.length, iconIdx: 1 },
    { label: "Delivered", value: completed.length, iconIdx: 2 },
    { label: "Pending", value: pendingTrips.length, iconIdx: 3 },
  ];

  const content = (
    <ScrollView style={styles.main}>
      <View style={styles.header}>
        <Text style={styles.pageTitle}>Dashboard</Text>
        <Text style={styles.pageSubtitle}>
          {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
        </Text>
      </View>
      <View style={styles.content}>
        <View style={styles.statsGrid}>
          {stats.map((s, i) => {
            const ic = STAT_ICONS[s.iconIdx];
            return (
              <View key={s.label} style={styles.statCard}>
                <View style={[styles.statIconBox, { backgroundColor: ic.color + "18" }]}>
                  <Ionicons name={ic.name} size={18} color={ic.color} />
                </View>
                <Text style={styles.statValue}>{s.value}</Text>
                <Text style={styles.statLabel}>{s.label}</Text>
              </View>
            );
          })}
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent Activity</Text>
            <Text style={styles.sectionCount}>{recentActivity.length} trips</Text>
          </View>
          {recentActivity.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>No trips yet</Text>
            </View>
          ) : (
            recentActivity.map((trip: Record<string, unknown>) => {
              const badge = statusBadge(trip.status as string, t);
              return (
                <View key={trip._id as string} style={styles.activityItem}>
                  <View style={[styles.statusDot, { backgroundColor: badge.text }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.activityTitle} numberOfLines={1}>
                      {trip.customerName as string} → {(trip.dropoffAddress as string).substring(0, 28)}
                    </Text>
                    <Text style={styles.activitySub}>
                      {(trip.riderName as string) ?? "Unassigned"} · {new Date(trip._creationTime as number).toLocaleTimeString()}
                    </Text>
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                    <Text style={[styles.statusBadgeText, { color: badge.text }]}>
                      {(trip.status as string).replace("_", " ").toUpperCase()}
                    </Text>
                  </View>
                </View>
              );
            })
          )}
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Rider Status</Text>
            <Text style={styles.sectionCount}>{riders.filter((r) => r.isActive).length} active</Text>
          </View>
          {riders.filter((r) => r.isActive).length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>No active riders</Text>
            </View>
          ) : (
            riders.filter((r) => r.isActive).map((rider) => {
              const badge = statusBadge(rider.status, t);
              return (
                <View key={rider._id} style={styles.riderRow}>
                  <View style={styles.avatarCircle}>
                    <Text style={styles.avatarText}>{rider.name.charAt(0).toUpperCase()}</Text>
                  </View>
                  <Text style={styles.riderName}>{rider.name}</Text>
                  <Text style={styles.riderVehicle}>{rider.vehicleType}</Text>
                  <Text style={[styles.riderStatus, { color: badge.text }]}>
                    {rider.status.toUpperCase()}
                  </Text>
                </View>
              );
            })
          )}
        </View>
      </View>
    </ScrollView>
  );

  if (isMobile) return content;
  return (
    <View style={styles.container}>
      <OwnerSidebar active="dashboard" />
      {content}
    </View>
  );
}
