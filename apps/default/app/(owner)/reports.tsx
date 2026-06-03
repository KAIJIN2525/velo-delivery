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
import { api } from "@/convex/_generated/api";
import { Ionicons } from "@expo/vector-icons";
import OwnerSidebar from "../../components/OwnerSidebar";
import { useTheme, type Theme } from "../../lib/theme";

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
    content: { padding: 20, paddingBottom: 40 },
    rangeRow: { flexDirection: "row", gap: 8, marginBottom: 20 },
    rangeBtn: {
      borderRadius: 100,
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surface,
    },
    rangeBtnActive: { backgroundColor: t.text, borderColor: t.text },
    rangeBtnText: { fontSize: 13, color: t.textSecondary, fontWeight: "500" },
    rangeBtnTextActive: { color: t.bg, fontWeight: "700" },
    summaryRow: { flexDirection: "row", gap: 12, marginBottom: 20 },
    summaryCard: {
      flex: 1,
      backgroundColor: t.surface,
      borderRadius: 14,
      padding: 16,
      alignItems: "center",
      borderWidth: 1,
      borderColor: t.border,
    },
    summaryValue: { fontSize: 26, fontWeight: "800", color: t.text },
    summaryLabel: { fontSize: 11, color: t.textSecondary, marginTop: 4, fontWeight: "500" },
    section: {
      backgroundColor: t.surface,
      borderRadius: 14,
      padding: 16,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: t.border,
    },
    sectionTitle: { fontSize: 14, fontWeight: "700", color: t.text, marginBottom: 16 },
    chart: { flexDirection: "row", height: 110, alignItems: "flex-end", gap: 4 },
    bar: { flex: 1, alignItems: "center", gap: 3 },
    barTrack: {
      flex: 1,
      width: "80%",
      backgroundColor: t.bgTertiary,
      borderRadius: 4,
      overflow: "hidden",
      justifyContent: "flex-end",
    },
    barFill: { width: "100%", backgroundColor: t.text, borderRadius: 4, minHeight: 2 },
    barLabel: { fontSize: 10, color: t.textSecondary },
    barCount: { fontSize: 10, fontWeight: "700", color: t.text },
    perfRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
      gap: 12,
    },
    perfRank: {
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: t.bgTertiary,
      alignItems: "center",
      justifyContent: "center",
    },
    perfRankText: { fontSize: 12, fontWeight: "700", color: t.textSecondary },
    perfName: { flex: 1, fontSize: 14, color: t.text, fontWeight: "600" },
    perfDeliveries: { fontSize: 13, color: t.textSecondary },
    perfTime: { fontSize: 13, color: t.text, fontWeight: "700" },
    emptyText: { color: t.textSecondary, fontSize: 14 },
  });
}

export default function ReportsScreen() {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);

  const allTrips = useQuery(api.trips.listAll) ?? [];
  const riders = useQuery(api.riders.listAll) ?? [];
  const [days, setDays] = useState(7);

  const now = Date.now();
  const cutoff = now - days * 24 * 60 * 60 * 1000;
  const filtered = allTrips.filter((t: Record<string, unknown>) => (t._creationTime as number) >= cutoff);
  const delivered = filtered.filter((t: Record<string, unknown>) => t.status === "delivered");
  const cancelled = filtered.filter((t: Record<string, unknown>) => t.status === "cancelled");

  const dailyCounts: Record<string, number> = {};
  for (let i = 0; i < days; i++) {
    const d = new Date(now - i * 86400000);
    const key = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    dailyCounts[key] = 0;
  }
  for (const trip of filtered) {
    const d = new Date((trip as Record<string, unknown>)._creationTime as number);
    const key = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    if (key in dailyCounts) dailyCounts[key]++;
  }
  const dailyData = Object.entries(dailyCounts).reverse();
  const maxCount = Math.max(...dailyData.map(([, v]) => v), 1);

  const riderPerf = riders.map((r) => {
    const rTrips = delivered.filter((t: Record<string, unknown>) => t.assignedRiderId === r._id);
    const timedTrips = rTrips.filter((t: Record<string, unknown>) => t.actualDurationMinutes);
    const avgTime = timedTrips.reduce(
      (sum: number, t: Record<string, unknown>) => sum + ((t.actualDurationMinutes as number) ?? 0), 0
    ) / (timedTrips.length || 1);
    return { name: r.name, deliveries: rTrips.length, avgTime: Math.round(avgTime) };
  }).sort((a, b) => b.deliveries - a.deliveries);

  void cancelled;

  const content = (
    <ScrollView style={styles.main}>
      <View style={styles.header}>
        <Text style={styles.pageTitle}>Reports</Text>
      </View>
      <View style={styles.content}>
        <View style={styles.rangeRow}>
          {[7, 14, 30].map((d) => (
            <TouchableOpacity
              key={d}
              style={[styles.rangeBtn, days === d && styles.rangeBtnActive]}
              onPress={() => setDays(d)}
            >
              <Text style={[styles.rangeBtnText, days === d && styles.rangeBtnTextActive]}>
                Last {d}d
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.summaryRow}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryValue}>{filtered.length}</Text>
            <Text style={styles.summaryLabel}>Total</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={[styles.summaryValue, { color: t.success }]}>{delivered.length}</Text>
            <Text style={styles.summaryLabel}>Delivered</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={[styles.summaryValue, { color: t.danger }]}>{cancelled.length}</Text>
            <Text style={styles.summaryLabel}>Cancelled</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Trips Per Day</Text>
          <View style={styles.chart}>
            {dailyData.map(([label, count]) => (
              <View key={label} style={styles.bar}>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      { height: `${(count / maxCount) * 100}%` as unknown as number },
                    ]}
                  />
                </View>
                <Text style={styles.barLabel}>{label.split(" ")[1]}</Text>
                <Text style={styles.barCount}>{count}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Rider Performance</Text>
          {riderPerf.length === 0 ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Ionicons name="bar-chart-outline" size={16} color={t.textTertiary} />
              <Text style={styles.emptyText}>No rider data yet</Text>
            </View>
          ) : (
            riderPerf.map((r, i) => (
              <View key={r.name} style={styles.perfRow}>
                <View style={styles.perfRank}>
                  <Text style={styles.perfRankText}>{i + 1}</Text>
                </View>
                <Text style={styles.perfName}>{r.name}</Text>
                <Text style={styles.perfDeliveries}>{r.deliveries} deliveries</Text>
                <Text style={styles.perfTime}>{r.avgTime > 0 ? `${r.avgTime}m avg` : "—"}</Text>
              </View>
            ))
          )}
        </View>
      </View>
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
