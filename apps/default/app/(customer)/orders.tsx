import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Modal,
  ScrollView,
} from "react-native";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, statusBadge, type Theme } from "../../lib/theme";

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
    subtitle: { color: "rgba(255,255,255,0.5)", fontSize: 13, marginTop: 2 },
    listContent: { padding: 16, gap: 10 },
    emptyState: { alignItems: "center", paddingVertical: 60 },
    emptyText: { color: t.textSecondary, fontSize: 14, marginTop: 12 },
    card: {
      backgroundColor: t.surface,
      borderRadius: 14,
      padding: 14,
      borderWidth: 1,
      borderColor: t.border,
    },
    cardTop: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 10,
    },
    date: { fontSize: 12, color: t.textSecondary, fontWeight: "500", flexShrink: 1 },
    badge: { borderRadius: 100, paddingHorizontal: 9, paddingVertical: 4, flexShrink: 0, marginLeft: 8 },
    badgeText: { fontSize: 11, fontWeight: "700" },
    routeRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 },
    routeDot: { width: 8, height: 8, borderRadius: 4 },
    routeText: { fontSize: 13, color: t.text, fontWeight: "500", flex: 1 },
    riderRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 },
    riderText: { fontSize: 12, color: t.textSecondary },
    chevron: { marginLeft: "auto" },
    modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
    modalCard: {
      backgroundColor: t.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      padding: 24,
      maxHeight: "85%",
      borderTopWidth: 1,
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderColor: t.border,
    },
    modalHandle: {
      width: 40,
      height: 4,
      backgroundColor: t.border,
      borderRadius: 2,
      alignSelf: "center",
      marginBottom: 20,
    },
    modalHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 20,
    },
    modalTitle: { fontSize: 18, fontWeight: "800", color: t.text },
    closeBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: t.bgTertiary,
      alignItems: "center",
      justifyContent: "center",
    },
    detailRow: { marginBottom: 14 },
    detailLabel: { fontSize: 11, fontWeight: "700", color: t.textSecondary, marginBottom: 3, letterSpacing: 0.4 },
    detailValue: { fontSize: 14, color: t.text, fontWeight: "500" },
  });
}

export default function CustomerOrders() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);

  const trips = useQuery(api.trips.listMyCustomerTrips) ?? [];
  const [selected, setSelected] = useState<Record<string, unknown> | null>(null);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Order History</Text>
        <Text style={styles.subtitle}>{trips.length} orders</Text>
      </View>
      <FlatList
        data={trips}
        keyExtractor={(t) => (t as Record<string, unknown>)._id as string}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="receipt-outline" size={40} color={t.textTertiary} />
            <Text style={styles.emptyText}>No orders yet</Text>
          </View>
        }
        renderItem={({ item: trip }: { item: Record<string, unknown> }) => {
          const badge = statusBadge(trip.status as string, t);
          return (
            <TouchableOpacity style={styles.card} onPress={() => setSelected(trip)}>
              <View style={styles.cardTop}>
                <Text style={styles.date}>
                  {new Date(trip._creationTime as number).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                </Text>
                <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                  <Text style={[styles.badgeText, { color: badge.text }]}>
                    {(trip.status as string).replace("_", " ").toUpperCase()}
                  </Text>
                </View>
              </View>
              <View style={styles.routeRow}>
                <View style={[styles.routeDot, { backgroundColor: t.success }]} />
                <Text style={styles.routeText} numberOfLines={1} ellipsizeMode="tail">
                  {trip.pickupAddress as string}
                </Text>
              </View>
              <View style={styles.routeRow}>
                <View style={[styles.routeDot, { backgroundColor: t.danger }]} />
                <Text style={styles.routeText} numberOfLines={1} ellipsizeMode="tail">
                  {trip.dropoffAddress as string}
                </Text>
              </View>
              {typeof trip.riderName === "string" && (
                <View style={styles.riderRow}>
                  <Ionicons name="bicycle-outline" size={13} color={t.textSecondary} />
                  <Text style={styles.riderText}>{trip.riderName}</Text>
                  <Ionicons name="chevron-forward" size={14} color={t.textTertiary} style={styles.chevron} />
                </View>
              )}
            </TouchableOpacity>
          );
        }}
      />

      <Modal visible={!!selected} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Order Details</Text>
              <TouchableOpacity style={styles.closeBtn} onPress={() => setSelected(null)}>
                <Ionicons name="close" size={18} color={t.text} />
              </TouchableOpacity>
            </View>
            {selected && (
              <ScrollView showsVerticalScrollIndicator={false}>
                {[
                  { label: "DATE", value: new Date(selected._creationTime as number).toLocaleString() },
                  { label: "STATUS", value: (selected.status as string).replace("_", " ").toUpperCase(), color: statusBadge(selected.status as string, t).text },
                  { label: "PICKUP", value: selected.pickupAddress as string },
                  { label: "DROPOFF", value: selected.dropoffAddress as string },
                  ...(typeof selected.riderName === "string" ? [{ label: "RIDER", value: selected.riderName }] : []),
                  ...(selected.actualDurationMinutes ? [{ label: "DELIVERY TIME", value: `${selected.actualDurationMinutes as number} minutes` }] : []),
                ].map((row) => (
                  <View key={row.label} style={styles.detailRow}>
                    <Text style={styles.detailLabel}>{row.label}</Text>
                    <Text style={[styles.detailValue, row.color ? { color: row.color } : {}]}>{row.value}</Text>
                  </View>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}
