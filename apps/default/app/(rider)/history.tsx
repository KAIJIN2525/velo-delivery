import React, { useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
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
    emptyText: { color: t.textSecondary, fontSize: 14, textAlign: "center", marginTop: 12 },
    card: {
      backgroundColor: t.surface,
      borderRadius: 14,
      padding: 14,
      borderWidth: 1,
      borderColor: t.border,
    },
    cardHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 10,
    },
    date: { fontSize: 12, color: t.textSecondary, fontWeight: "500" },
    badge: { borderRadius: 100, paddingHorizontal: 9, paddingVertical: 4 },
    badgeText: { fontSize: 11, fontWeight: "700" },
    routeRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
    routeDot: { width: 8, height: 8, borderRadius: 4 },
    routeDotConnector: { width: 1, height: 12, backgroundColor: t.border, marginLeft: 3 },
    routeText: { fontSize: 13, color: t.text, fontWeight: "500", flex: 1 },
    metaRow: { flexDirection: "row", gap: 16, marginTop: 4 },
    metaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
    metaText: { fontSize: 12, color: t.textSecondary },
  });
}

export default function RiderHistory() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const trips = useQuery(api.trips.listMyRiderTrips) ?? [];

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>My Trips</Text>
        <Text style={styles.subtitle}>{trips.length} total</Text>
      </View>
      <FlatList
        data={trips}
        keyExtractor={(t) => (t as Record<string, unknown>)._id as string}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="cube-outline" size={40} color={t.textTertiary} />
            <Text style={styles.emptyText}>No trips yet.{"\n"}Accept your first dispatch!</Text>
          </View>
        }
        renderItem={({ item: trip }: { item: Record<string, unknown> }) => {
          const badge = statusBadge(trip.status as string, t);
          return (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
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
                <Text style={styles.routeText} numberOfLines={1}>
                  {(trip.pickupAddress as string).substring(0, 30)}
                </Text>
              </View>
              <View style={{ paddingLeft: 3, marginBottom: 2 }}>
                <View style={styles.routeDotConnector} />
              </View>
              <View style={styles.routeRow}>
                <View style={[styles.routeDot, { backgroundColor: t.danger }]} />
                <Text style={styles.routeText} numberOfLines={1}>
                  {(trip.dropoffAddress as string).substring(0, 30)}
                </Text>
              </View>
              <View style={styles.metaRow}>
                <View style={styles.metaItem}>
                  <Ionicons name="person-outline" size={12} color={t.textSecondary} />
                  <Text style={styles.metaText}>{trip.customerName as string}</Text>
                </View>
                {!!(trip.actualDurationMinutes) && (
                  <View style={styles.metaItem}>
                    <Ionicons name="time-outline" size={12} color={t.textSecondary} />
                    <Text style={styles.metaText}>{trip.actualDurationMinutes as number}min</Text>
                  </View>
                )}
                {!!(trip.deliveryPhotoId) && (
                  <View style={styles.metaItem}>
                    <Ionicons name="camera" size={12} color={t.success} />
                    <Text style={[styles.metaText, { color: t.success }]}>Photo saved</Text>
                  </View>
                )}
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}
