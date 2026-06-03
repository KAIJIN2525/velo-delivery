import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Modal,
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
    wrapper: { flex: 1, flexDirection: "row", backgroundColor: t.bg },
    main: { flex: 1, backgroundColor: t.bgSecondary },
    header: {
      padding: 20,
      paddingTop: 52,
      backgroundColor: t.bg,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
    },
    pageTitle: { fontSize: 22, fontWeight: "800", color: t.text, letterSpacing: -0.5 },
    pageSubtitle: { fontSize: 13, color: t.textSecondary, marginTop: 2 },
    listContent: { padding: 16, gap: 10 },
    card: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: t.surface,
      borderRadius: 14,
      padding: 14,
      gap: 12,
      borderWidth: 1,
      borderColor: t.border,
    },
    avatar: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: t.bgTertiary,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarText: { fontWeight: "800", color: t.text, fontSize: 17 },
    name: { fontSize: 14, fontWeight: "700", color: t.text },
    address: { fontSize: 12, color: t.textSecondary, marginTop: 2 },
    tripCount: { fontSize: 20, fontWeight: "800", color: t.text },
    tripLabel: { fontSize: 11, color: t.textSecondary, textAlign: "right" },
    emptyState: { alignItems: "center", paddingVertical: 60 },
    emptyText: { color: t.textSecondary, fontSize: 14, marginTop: 12 },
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
    modalTitle: { fontSize: 20, fontWeight: "800", color: t.text },
    closeBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: t.bgTertiary,
      alignItems: "center",
      justifyContent: "center",
    },
    detailLabel: { fontSize: 11, color: t.textSecondary, marginBottom: 3, marginTop: 14, fontWeight: "700", letterSpacing: 0.4 },
    detailValue: { fontSize: 14, color: t.text, fontWeight: "500" },
    tripRow: {
      flexDirection: "row",
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
      gap: 10,
    },
    tripDate: { fontSize: 12, color: t.textSecondary, width: 80 },
    tripAddr: { flex: 1, fontSize: 12, color: t.text },
    tripStatus: { fontSize: 12, fontWeight: "700" },
  });
}

export default function CustomersScreen() {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);

  const customers = useQuery(api.customers.listAll) ?? [];
  const allTrips = useQuery(api.trips.listAll) ?? [];
  const [selected, setSelected] = useState<Record<string, unknown> | null>(null);

  function getCustomerTrips(customerId: string) {
    return allTrips.filter((t: Record<string, unknown>) => t.customerId === customerId);
  }

  const content = (
    <View style={styles.main}>
      <View style={styles.header}>
        <Text style={styles.pageTitle}>Customers</Text>
        <Text style={styles.pageSubtitle}>{customers.length} registered</Text>
      </View>
      <FlatList
        data={customers}
        keyExtractor={(c) => c._id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="people-outline" size={40} color={t.textTertiary} />
            <Text style={styles.emptyText}>No customers yet</Text>
          </View>
        }
        renderItem={({ item: c }) => (
          <TouchableOpacity style={styles.card} onPress={() => setSelected(c as Record<string, unknown>)}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{c.name.charAt(0).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{c.name}</Text>
              <Text style={styles.address} numberOfLines={1}>{c.defaultAddress ?? "No address"}</Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={styles.tripCount}>{c.totalTrips}</Text>
              <Text style={styles.tripLabel}>trips</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={t.textTertiary} />
          </TouchableOpacity>
        )}
      />
      <Modal visible={!!selected} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{selected?.name as string}</Text>
              <TouchableOpacity style={styles.closeBtn} onPress={() => setSelected(null)}>
                <Ionicons name="close" size={18} color={t.text} />
              </TouchableOpacity>
            </View>
            {selected && (
              <ScrollView showsVerticalScrollIndicator={false}>
                <Text style={styles.detailLabel}>PHONE</Text>
                <Text style={styles.detailValue}>{selected.phone as string}</Text>
                <Text style={styles.detailLabel}>DEFAULT ADDRESS</Text>
                <Text style={styles.detailValue}>{(selected.defaultAddress as string) ?? "Not set"}</Text>
                <Text style={styles.detailLabel}>TOTAL TRIPS</Text>
                <Text style={styles.detailValue}>{selected.totalTrips as number}</Text>
                <Text style={styles.detailLabel}>RECENT TRIPS</Text>
                {getCustomerTrips(selected._id as string).slice(0, 5).map((trip: Record<string, unknown>) => {
                  const badge = statusBadge(trip.status as string, t);
                  return (
                    <View key={trip._id as string} style={styles.tripRow}>
                      <Text style={styles.tripDate}>{new Date(trip._creationTime as number).toLocaleDateString()}</Text>
                      <Text style={styles.tripAddr} numberOfLines={1}>{(trip.dropoffAddress as string).substring(0, 30)}</Text>
                      <Text style={[styles.tripStatus, { color: badge.text }]}>
                        {(trip.status as string).toUpperCase()}
                      </Text>
                    </View>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );

  if (isMobile) return content;
  return (
    <View style={styles.wrapper}>
      <OwnerSidebar active="customers" />
      {content}
    </View>
  );
}
