import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
} from "react-native";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, statusBadge, type Theme } from "../../lib/theme";
import { shortAddress } from "../../lib/address";

// ─── Helpers ─────────────────────────────────────────────────────────────────
const NAIRA = "₦";

function fmtNaira(amount: number) {
  return `${NAIRA}${amount.toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtTime(ts: number) {
  return new Date(ts).toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit", hour12: false });
}

function fmtDate(ts: number) {
  const d = new Date(ts);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
  if (d >= today) return `Today, ${d.toLocaleDateString("en-NG", { month: "short", day: "numeric" })}`;
  if (d >= yesterday) return `Yesterday, ${d.toLocaleDateString("en-NG", { month: "short", day: "numeric" })}`;
  return d.toLocaleDateString("en-NG", { month: "short", day: "numeric" });
}

function calcStreak(trips: Record<string, unknown>[]) {
  const delivered = trips.filter((t) => t.status === "delivered" && t.deliveredAt);
  const days = new Set(delivered.map((t) => {
    const d = new Date(t.deliveredAt as number); d.setHours(0, 0, 0, 0); return d.getTime();
  }));
  let streak = 0;
  let check = new Date(); check.setHours(0, 0, 0, 0);
  while (days.has(check.getTime())) {
    streak++;
    check.setDate(check.getDate() - 1);
  }
  return streak;
}

function calcPerformance(trips: Record<string, unknown>[]) {
  const now = Date.now();
  const thisMonth = trips.filter((t) => t.status === "delivered" && (t._creationTime as number) >= now - 30 * 86400000).length;
  const lastMonth = trips.filter((t) => t.status === "delivered" && (t._creationTime as number) >= now - 60 * 86400000 && (t._creationTime as number) < now - 30 * 86400000).length;
  if (lastMonth === 0) return thisMonth > 0 ? 100 : 0;
  return Math.round(((thisMonth - lastMonth) / lastMonth) * 100);
}

// Estimated earnings per trip (₦1,500 base + ₦100/min)
function estimateEarning(mins: number | undefined) {
  return 1500 + (mins ?? 20) * 100;
}

function createStyles(t: Theme) {
  const isLight = t.bg === "#FFFFFF";
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bgSecondary },
    // Top bar
    topBar: {
      backgroundColor: "#000000",
      flexDirection: "row", justifyContent: "space-between", alignItems: "center",
      paddingHorizontal: 20, paddingTop: 52, paddingBottom: 16,
    },
    topBarLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
    topBarBrand: { color: "#FFFFFF", fontSize: 16, fontWeight: "900", letterSpacing: 1 },
    topBarRight: { flexDirection: "row", gap: 16 },
    // Header
    pageHeader: { paddingHorizontal: 20, paddingTop: 22, paddingBottom: 16, backgroundColor: t.bg },
    pageTitle: { fontSize: 26, fontWeight: "800", color: t.text, letterSpacing: -0.5 },
    // Summary cards
    summaryRow: { flexDirection: "row", gap: 12, paddingHorizontal: 20, marginBottom: 12 },
    summaryCard: {
      flex: 1, backgroundColor: t.surface, borderRadius: 14, padding: 16,
      borderWidth: 1, borderColor: t.border,
    },
    summaryLabel: { fontSize: 10, fontWeight: "700", color: t.textSecondary, letterSpacing: 0.7, marginBottom: 6 },
    summaryValue: { fontSize: 22, fontWeight: "800", color: t.text },
    // Streak card
    streakCard: {
      marginHorizontal: 20, marginBottom: 20,
      backgroundColor: t.surface, borderRadius: 14, padding: 16,
      borderWidth: 1, borderColor: t.border,
      flexDirection: "row", alignItems: "center", gap: 10,
    },
    streakLabel: { fontSize: 10, fontWeight: "700", color: t.textSecondary, letterSpacing: 0.7, marginBottom: 4 },
    streakValue: { fontSize: 20, fontWeight: "800", color: t.text },
    // Section
    sectionRow: {
      flexDirection: "row", justifyContent: "space-between", alignItems: "center",
      paddingHorizontal: 20, marginBottom: 12,
    },
    sectionTitle: { fontSize: 18, fontWeight: "800", color: t.text },
    sectionDate: { fontSize: 12, color: t.textSecondary },
    // Trip card
    tripCard: {
      backgroundColor: t.surface, marginHorizontal: 20, marginBottom: 10,
      borderRadius: 14, overflow: "hidden",
      borderWidth: 1, borderColor: t.border,
    },
    tripCardTop: {
      flexDirection: "row", justifyContent: "space-between", alignItems: "center",
      paddingHorizontal: 14, paddingTop: 14, paddingBottom: 10,
    },
    completedChip: {
      backgroundColor: t.bgTertiary, borderRadius: 6,
      paddingHorizontal: 8, paddingVertical: 3,
    },
    completedChipText: { fontSize: 10, fontWeight: "800", color: t.textSecondary, letterSpacing: 0.5 },
    expressChip: { backgroundColor: "#000000", borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
    expressChipText: { fontSize: 10, fontWeight: "800", color: "#FFFFFF", letterSpacing: 0.5 },
    cancelledChip: { backgroundColor: t.dangerLight, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
    cancelledChipText: { fontSize: 10, fontWeight: "800", color: t.danger, letterSpacing: 0.5 },
    tripAmount: { fontSize: 16, fontWeight: "800", color: "#16A34A" },
    tripAmountNeg: { fontSize: 16, fontWeight: "800", color: t.danger },
    // Route rows
    routeSection: { paddingHorizontal: 14, paddingBottom: 10 },
    routeRow: { flexDirection: "row", alignItems: "flex-start", gap: 10, marginBottom: 6 },
    routeDotFilled: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#000000", marginTop: 4 },
    routeDotOutlined: {
      width: 8, height: 8, borderRadius: 4,
      borderWidth: 1.5, borderColor: "#000000",
      backgroundColor: "transparent", marginTop: 4,
    },
    routeInfo: { flex: 1 },
    routeTimeLabel: { fontSize: 10, fontWeight: "700", color: t.textSecondary, letterSpacing: 0.5 },
    routeAddress: { fontSize: 13, fontWeight: "500", color: t.text, marginTop: 1 },
    chevronWrap: { justifyContent: "center", paddingTop: 2 },
    // Connector
    connector: { width: 1, height: 12, backgroundColor: t.border, marginLeft: 24, marginBottom: 4 },
    // Trip footer
    tripFooter: {
      flexDirection: "row", justifyContent: "space-between",
      paddingHorizontal: 14, paddingVertical: 10,
      borderTopWidth: 1, borderTopColor: t.border,
    },
    tripDate: { fontSize: 12, color: t.textSecondary },
    tripDuration: { fontSize: 12, color: t.textSecondary },
    // Performance banner
    perfBanner: {
      marginHorizontal: 20, marginBottom: 12, borderRadius: 16,
      backgroundColor: "#111111", padding: 28,
      alignItems: "center", justifyContent: "center",
    },
    perfText: {
      color: "#FFFFFF", fontSize: 18, fontWeight: "700",
      textAlign: "center", lineHeight: 26,
    },
    // Load more
    loadMoreBtn: {
      marginHorizontal: 20, marginVertical: 20,
      borderRadius: 100, paddingVertical: 14,
      alignItems: "center",
      borderWidth: 1, borderColor: t.border,
      backgroundColor: t.surface,
    },
    loadMoreText: { fontSize: 13, fontWeight: "700", color: t.text, letterSpacing: 0.5 },
    // Empty
    emptyState: { alignItems: "center", paddingVertical: 60 },
    emptyText: { color: t.textSecondary, fontSize: 14, marginTop: 12, textAlign: "center" },
  });
}

export default function RiderHistory() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);

  const rider   = useQuery(api.riders.getMyRider);
  const trips   = (useQuery(api.trips.listMyRiderTrips) ?? []) as Record<string, unknown>[];
  const earnings = useQuery(api.payments.getEarningsByRider);

  const streak = useMemo(() => calcStreak(trips), [trips]);
  const perfPct = useMemo(() => calcPerformance(trips), [trips]);

  const now = Date.now();
  const last30 = trips.filter((t) => (t._creationTime as number) >= now - 30 * 86400000);
  const totalEarned = earnings?.totalEarned ?? 0;
  const [showAll, setShowAll] = useState(false);
  const visibleTrips = showAll ? trips : last30;

  // Show performance banner after every 3rd trip card
  const BANNER_AFTER = 2;

  return (
    <View style={styles.container}>
      {/* Top bar */}
      <View style={styles.topBar}>
        <View style={styles.topBarLeft}>
          <Ionicons name="bus-outline" size={18} color="#FFFFFF" />
          <Text style={styles.topBarBrand}>VELO</Text>
        </View>
      </View>

      <FlatList
        data={visibleTrips}
        keyExtractor={(item) => item._id as string}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
        ListHeaderComponent={
          <>
            {/* Page title */}
            <View style={styles.pageHeader}>
              <Text style={styles.pageTitle}>Rider History</Text>
            </View>

            {/* Summary */}
            <View style={styles.summaryRow}>
              <View style={styles.summaryCard}>
                <Text style={styles.summaryLabel}>TOTAL TRIPS</Text>
                <Text style={styles.summaryValue}>{rider?.totalDeliveries ?? 0}</Text>
              </View>
              <View style={styles.summaryCard}>
                <Text style={styles.summaryLabel}>EARNINGS</Text>
                <Text style={[styles.summaryValue, { fontSize: 18 }]}>{fmtNaira(totalEarned)}</Text>
              </View>
            </View>

            {/* Streak */}
            <View style={styles.streakCard}>
              <Ionicons name="flash" size={22} color="#D97706" />
              <View>
                <Text style={styles.streakLabel}>ACTIVE STREAK</Text>
                <Text style={styles.streakValue}>{streak} Day{streak !== 1 ? "s" : ""}</Text>
              </View>
            </View>

            {/* Section header */}
            <View style={styles.sectionRow}>
              <Text style={styles.sectionTitle}>{showAll ? "All Trips" : "Last 30 Days"}</Text>
              <Text style={styles.sectionDate}>
                {new Date(now - 30 * 86400000).toLocaleDateString("en-NG", { month: "short", day: "numeric" })}
                {" – "}
                {new Date().toLocaleDateString("en-NG", { month: "short", day: "numeric" })}
              </Text>
            </View>

            {last30.length === 0 && (
              <View style={styles.emptyState}>
                <Ionicons name="receipt-outline" size={40} color={t.textTertiary} />
                <Text style={styles.emptyText}>No trips in the last 30 days.{"\n"}Complete your first delivery!</Text>
              </View>
            )}
          </>
        }
        ListFooterComponent={
          trips.length > last30.length ? (
            <TouchableOpacity style={styles.loadMoreBtn} onPress={() => setShowAll((v) => !v)}>
              <Text style={styles.loadMoreText}>{showAll ? "SHOW RECENT ONLY" : "LOAD EARLIER TRIPS"}</Text>
            </TouchableOpacity>
          ) : null
        }
        renderItem={({ item: trip, index }) => {
          const status = trip.status as string;
          const isDelivered = status === "delivered";
          const isCancelled = status === "cancelled";
          const duration = trip.actualDurationMinutes as number | undefined;
          const earning = estimateEarning(duration);
          const pickupTime = trip.pickedUpAt ? fmtTime(trip.pickedUpAt as number) : null;
          const deliverTime = trip.deliveredAt ? fmtTime(trip.deliveredAt as number) : null;

          const cardEl = (
            <View style={styles.tripCard}>
              <View style={styles.tripCardTop}>
                {isCancelled ? (
                  <View style={styles.cancelledChip}>
                    <Text style={styles.cancelledChipText}>CANCELLED</Text>
                  </View>
                ) : index % 5 === 3 ? (
                  <View style={styles.expressChip}>
                    <Text style={styles.expressChipText}>EXPRESS</Text>
                  </View>
                ) : (
                  <View style={styles.completedChip}>
                    <Text style={styles.completedChipText}>COMPLETED</Text>
                  </View>
                )}
                <Text style={isCancelled ? styles.tripAmountNeg : styles.tripAmount}>
                  {isCancelled ? "—" : `+${fmtNaira(earning)}`}
                </Text>
              </View>

              <View style={styles.routeSection}>
                {/* Pickup */}
                <View style={styles.routeRow}>
                  <View style={styles.routeDotFilled} />
                  <View style={styles.routeInfo}>
                    <Text style={styles.routeTimeLabel}>
                      PICKUP{pickupTime ? ` • ${pickupTime}` : ""}
                    </Text>
                    <Text style={styles.routeAddress} numberOfLines={1}>
                      {shortAddress(trip.pickupAddress as string)}
                    </Text>
                  </View>
                  <View style={styles.chevronWrap}>
                    <Ionicons name="chevron-forward" size={16} color={t.textTertiary} />
                  </View>
                </View>
                <View style={styles.connector} />
                {/* Dropoff */}
                <View style={styles.routeRow}>
                  <View style={styles.routeDotOutlined} />
                  <View style={styles.routeInfo}>
                    <Text style={styles.routeTimeLabel}>
                      DROPOFF{deliverTime ? ` • ${deliverTime}` : ""}
                    </Text>
                    <Text style={styles.routeAddress} numberOfLines={1}>
                      {shortAddress(trip.dropoffAddress as string)}
                    </Text>
                  </View>
                  <View style={styles.chevronWrap}>
                    <Ionicons name="chevron-forward" size={16} color={t.textTertiary} />
                  </View>
                </View>
              </View>

              <View style={styles.tripFooter}>
                <Text style={styles.tripDate}>{fmtDate(trip._creationTime as number)}</Text>
                {duration ? (
                  <Text style={styles.tripDuration}>{duration} mins total</Text>
                ) : null}
              </View>
            </View>
          );

          // Insert performance banner after 3rd item
          if (index === BANNER_AFTER && perfPct !== 0) {
            return (
              <>
                {cardEl}
                <View style={styles.perfBanner}>
                  <Text style={styles.perfText}>
                    Your performance is {perfPct > 0 ? "up" : "down"} {Math.abs(perfPct)}%{"\n"}this month.
                  </Text>
                </View>
              </>
            );
          }
          return cardEl;
        }}
      />
    </View>
  );
}
