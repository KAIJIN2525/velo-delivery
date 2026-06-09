import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  useWindowDimensions,
} from "react-native";
import { useQuery } from "convex/react";
import { useRouter } from "expo-router";
import { api } from "@/convex/_generated/api";
import { Ionicons } from "@expo/vector-icons";
import OwnerSidebar from "../../components/OwnerSidebar";
import { useTheme, type Theme } from "../../lib/theme";

function naira(n: number) {
  return `₦${n.toLocaleString("en")}`;
}

function createStyles(t: Theme) {
  return StyleSheet.create({
    wrapper: { flex: 1, flexDirection: "row", backgroundColor: t.bg },
    main: { flex: 1, backgroundColor: t.bgSecondary },
    header: {
      backgroundColor: t.bg,
      paddingHorizontal: 20,
      paddingTop: 52,
      paddingBottom: 16,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
    },
    pageTitle: { fontSize: 22, fontWeight: "800", color: t.text, letterSpacing: -0.5 },
    pageSub: { fontSize: 13, color: t.textSecondary, marginTop: 2 },
    content: { padding: 20, paddingBottom: 40 },
    rangeRow: { flexDirection: "row", gap: 8, marginBottom: 20 },
    rangeBtn: {
      borderRadius: 100, paddingHorizontal: 16, paddingVertical: 8,
      borderWidth: 1, borderColor: t.border, backgroundColor: t.surface,
    },
    rangeBtnActive: { backgroundColor: t.text, borderColor: t.text },
    rangeBtnText: { fontSize: 13, color: t.textSecondary, fontWeight: "500" },
    rangeBtnTextActive: { color: t.bg, fontWeight: "700" },

    // Summary cards
    cardRow: { flexDirection: "row", gap: 12, marginBottom: 12 },
    card: {
      flex: 1, backgroundColor: t.surface, borderRadius: 14, padding: 14,
      borderWidth: 1, borderColor: t.border,
    },
    cardLabel: { fontSize: 11, color: t.textSecondary, fontWeight: "600", marginBottom: 6 },
    cardValue: { fontSize: 22, fontWeight: "800", color: t.text },
    cardValueSm: { fontSize: 17, fontWeight: "800", color: t.text },

    section: {
      backgroundColor: t.surface, borderRadius: 14, padding: 16,
      marginBottom: 16, borderWidth: 1, borderColor: t.border,
    },
    sectionTitle: { fontSize: 14, fontWeight: "700", color: t.text, marginBottom: 16 },

    // Chart
    chart: { flexDirection: "row", height: 120, alignItems: "flex-end", gap: 4 },
    bar: { flex: 1, alignItems: "center", gap: 3 },
    barTrack: { flex: 1, width: "78%", backgroundColor: t.bgTertiary, borderRadius: 4, overflow: "hidden", justifyContent: "flex-end" },
    barFill: { width: "100%", backgroundColor: t.text, borderRadius: 4, minHeight: 2 },
    barLabel: { fontSize: 9, color: t.textSecondary },
    barCount: { fontSize: 10, fontWeight: "700", color: t.text },

    // Rider rows
    perfRow: {
      flexDirection: "row", alignItems: "center",
      paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: t.border, gap: 12,
    },
    perfRank: {
      width: 26, height: 26, borderRadius: 13, backgroundColor: t.bgTertiary,
      alignItems: "center", justifyContent: "center",
    },
    perfRankText: { fontSize: 12, fontWeight: "700", color: t.textSecondary },
    perfName: { flex: 1, fontSize: 14, color: t.text, fontWeight: "600" },
    perfMeta: { fontSize: 12, color: t.textSecondary },
    perfEarned: { fontSize: 13, color: t.text, fontWeight: "700", minWidth: 64, textAlign: "right" },

    // Zone rows
    zoneRow: { marginBottom: 12 },
    zoneTop: { flexDirection: "row", justifyContent: "space-between", marginBottom: 6 },
    zoneName: { fontSize: 13, color: t.text, fontWeight: "600" },
    zoneCount: { fontSize: 13, color: t.textSecondary, fontWeight: "600" },
    zoneBarBg: { height: 6, backgroundColor: t.bgTertiary, borderRadius: 3, overflow: "hidden" },
    zoneBarFill: { height: 6, backgroundColor: t.text, borderRadius: 3 },

    emptyRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    emptyText: { color: t.textSecondary, fontSize: 14 },

    // Locked (Free) state
    lockCard: {
      margin: 20, marginTop: 40, alignItems: "center",
      backgroundColor: t.surface, borderRadius: 18, padding: 28,
      borderWidth: 1, borderColor: t.border,
    },
    lockIcon: {
      width: 64, height: 64, borderRadius: 32, backgroundColor: t.bgTertiary,
      alignItems: "center", justifyContent: "center", marginBottom: 16,
    },
    lockTitle: { fontSize: 18, fontWeight: "800", color: t.text, marginBottom: 8, textAlign: "center" },
    lockText: { fontSize: 14, color: t.textSecondary, textAlign: "center", lineHeight: 20, marginBottom: 20 },
    lockBtn: {
      flexDirection: "row", alignItems: "center", gap: 8,
      backgroundColor: t.text, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 24,
    },
    lockBtnText: { color: t.bg, fontWeight: "800", fontSize: 15 },
  });
}

export default function ReportsScreen() {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const router = useRouter();

  const [days, setDays] = useState(7);
  const plan = useQuery(api.subscriptions.getMyPlan);
  const isBusiness = plan?.plan === "business";
  const locked = plan !== undefined && !isBusiness;
  const data = useQuery(api.reports.getAnalytics, isBusiness ? { days } : "skip");

  const maxDaily = Math.max(...(data?.daily.map((d) => d.count) ?? [0]), 1);
  const maxZone = Math.max(...(data?.zones.map((z) => z.count) ?? [0]), 1);

  const content = (
    <ScrollView style={styles.main}>
      <View style={styles.header}>
        <Text style={styles.pageTitle}>Reports</Text>
        <Text style={styles.pageSub}>Delivery performance & rider insights</Text>
      </View>

      {locked ? (
        <View style={styles.lockCard}>
          <View style={styles.lockIcon}>
            <Ionicons name="lock-closed" size={28} color={t.textSecondary} />
          </View>
          <Text style={styles.lockTitle}>Analytics is a Business feature</Text>
          <Text style={styles.lockText}>
            Upgrade to Business to unlock trip trends, completion rate, rider
            leaderboards, payout totals and your busiest delivery zones.
          </Text>
          <TouchableOpacity style={styles.lockBtn} onPress={() => router.push("/(owner)/plans")}>
            <Ionicons name="rocket-outline" size={18} color={t.bg} />
            <Text style={styles.lockBtnText}>View Plans</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.content}>
          {/* Range selector */}
          <View style={styles.rangeRow}>
            {[7, 14, 30].map((d) => (
              <TouchableOpacity
                key={d}
                style={[styles.rangeBtn, days === d && styles.rangeBtnActive]}
                onPress={() => setDays(d)}
              >
                <Text style={[styles.rangeBtnText, days === d && styles.rangeBtnTextActive]}>Last {d}d</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Summary cards */}
          <View style={styles.cardRow}>
            <View style={styles.card}>
              <Text style={styles.cardLabel}>Total Trips</Text>
              <Text style={styles.cardValue}>{data?.totals.total ?? 0}</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.cardLabel}>Delivered</Text>
              <Text style={[styles.cardValue, { color: t.success }]}>{data?.totals.delivered ?? 0}</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.cardLabel}>Completion</Text>
              <Text style={styles.cardValue}>{data?.totals.completionRate ?? 0}%</Text>
            </View>
          </View>
          <View style={styles.cardRow}>
            <View style={styles.card}>
              <Text style={styles.cardLabel}>Avg Time</Text>
              <Text style={styles.cardValue}>{data?.totals.avgMinutes ? `${data.totals.avgMinutes}m` : "—"}</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.cardLabel}>Cancelled</Text>
              <Text style={[styles.cardValue, { color: t.danger }]}>{data?.totals.cancelled ?? 0}</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.cardLabel}>Rider Payouts</Text>
              <Text style={styles.cardValueSm}>{naira(data?.totals.riderCost ?? 0)}</Text>
            </View>
          </View>

          {/* Trips per day */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Trips Per Day</Text>
            <View style={styles.chart}>
              {(data?.daily ?? []).map((d, i) => (
                <View key={`${d.label}-${i}`} style={styles.bar}>
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, { height: `${(d.count / maxDaily) * 100}%` as unknown as number }]} />
                  </View>
                  <Text style={styles.barLabel}>{d.label.split(" ")[1]}</Text>
                  <Text style={styles.barCount}>{d.count}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Rider performance */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Rider Performance</Text>
            {(data?.riders.length ?? 0) === 0 ? (
              <View style={styles.emptyRow}>
                <Ionicons name="bicycle-outline" size={16} color={t.textTertiary} />
                <Text style={styles.emptyText}>No completed deliveries in this period</Text>
              </View>
            ) : (
              data!.riders.map((r, i) => (
                <View key={`${r.name}-${i}`} style={styles.perfRow}>
                  <View style={styles.perfRank}>
                    <Text style={styles.perfRankText}>{i + 1}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.perfName}>{r.name}</Text>
                    <Text style={styles.perfMeta}>
                      {r.deliveries} deliver{r.deliveries === 1 ? "y" : "ies"}
                      {r.avgMinutes > 0 ? ` · ${r.avgMinutes}m avg` : ""}
                    </Text>
                  </View>
                  <Text style={styles.perfEarned}>{naira(r.earned)}</Text>
                </View>
              ))
            )}
          </View>

          {/* Top zones */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Top Delivery Zones</Text>
            {(data?.zones.length ?? 0) === 0 ? (
              <View style={styles.emptyRow}>
                <Ionicons name="map-outline" size={16} color={t.textTertiary} />
                <Text style={styles.emptyText}>No zoned trips in this period</Text>
              </View>
            ) : (
              data!.zones.map((z, i) => (
                <View key={`${z.name}-${i}`} style={styles.zoneRow}>
                  <View style={styles.zoneTop}>
                    <Text style={styles.zoneName}>{z.name}</Text>
                    <Text style={styles.zoneCount}>{z.count} trip{z.count === 1 ? "" : "s"}</Text>
                  </View>
                  <View style={styles.zoneBarBg}>
                    <View style={[styles.zoneBarFill, { width: `${(z.count / maxZone) * 100}%` as unknown as number }]} />
                  </View>
                </View>
              ))
            )}
          </View>
        </View>
      )}
    </ScrollView>
  );

  if (isMobile) return content;
  return (
    <View style={styles.wrapper}>
      <OwnerSidebar active="reports" />
      {content}
    </View>
  );
}
