import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  useWindowDimensions,
  Modal,
} from "react-native";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { Ionicons } from "@expo/vector-icons";
import OwnerSidebar from "../../components/OwnerSidebar";
import { useTheme, statusBadge, type Theme } from "../../lib/theme";
import { useToast } from "../../lib/toast";
import { useConfirm } from "../../lib/confirm";
import { STATUS_LABELS } from "../../lib/colors";
import { openWhatsApp, statusMessage } from "../../lib/whatsapp";

const COLUMNS = ["pending", "assigned", "picked_up", "in_transit", "delivered"] as const;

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
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    pageTitle: { fontSize: 22, fontWeight: "800", color: t.text, letterSpacing: -0.5 },
    pageSubtitle: { fontSize: 13, color: t.textSecondary, marginTop: 2 },
    board: { padding: 16, gap: 10, alignItems: "flex-start" },
    column: {
      width: 210,
      backgroundColor: t.surface,
      borderRadius: 14,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: t.border,
    },
    columnHeader: {
      flexDirection: "row",
      alignItems: "center",
      padding: 12,
      gap: 7,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
    },
    colDot: { width: 7, height: 7, borderRadius: 4 },
    columnTitle: { flex: 1, fontSize: 12, fontWeight: "700", color: t.text },
    columnCount: {
      fontSize: 11,
      color: t.textSecondary,
      fontWeight: "700",
      backgroundColor: t.bgTertiary,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 100,
    },
    columnScroll: { maxHeight: 500 },
    tripCard: {
      margin: 8,
      borderRadius: 10,
      padding: 12,
      backgroundColor: t.bgSecondary,
      borderWidth: 1,
      borderColor: t.border,
    },
    tripCustomer: { fontSize: 13, fontWeight: "700", color: t.text, marginBottom: 4 },
    tripAddress: { fontSize: 12, color: t.textSecondary, marginBottom: 4 },
    tripRider: { fontSize: 12, color: t.text, fontWeight: "500" },
    tripTime: { fontSize: 11, color: t.textTertiary, marginTop: 4 },
    emptyCol: { padding: 20, alignItems: "center" },
    emptyColText: { color: t.textTertiary, fontSize: 12 },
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
    detailRow: { marginBottom: 16 },
    detailLabel: { fontSize: 11, fontWeight: "700", color: t.textSecondary, marginBottom: 4, letterSpacing: 0.4 },
    detailValue: { fontSize: 14, color: t.text, fontWeight: "500" },
    modalActions: { flexDirection: "row", gap: 10, marginTop: 20 },
    reassignBtn: {
      flex: 1,
      backgroundColor: t.bgTertiary,
      borderRadius: 12,
      paddingVertical: 12,
      alignItems: "center",
      borderWidth: 1,
      borderColor: t.border,
    },
    reassignBtnText: { fontWeight: "600", color: t.text, fontSize: 13 },
    cancelBtn: {
      flex: 1,
      backgroundColor: t.dangerLight,
      borderRadius: 12,
      paddingVertical: 12,
      alignItems: "center",
    },
    cancelBtnText: { fontWeight: "600", color: t.danger, fontSize: 13 },
    reassignList: {
      marginTop: 16,
      borderTopWidth: 1,
      borderTopColor: t.border,
      paddingTop: 16,
    },
    reassignTitle: { fontSize: 13, fontWeight: "700", marginBottom: 10, color: t.text },
    reassignItem: {
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
    },
    reassignItemText: { fontSize: 14, color: t.text },
    whatsappBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: "#25D366",
      borderRadius: 12,
      paddingVertical: 14,
      marginTop: 4,
    },
    whatsappBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },
  });
}

export default function ActiveTripsScreen() {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const toast = useToast();
  const confirm = useConfirm();

  const activeTrips = useQuery(api.trips.listActive) ?? [];
  const allTrips = useQuery(api.trips.listAll) ?? [];
  const availableRiders = useQuery(api.riders.listAvailable) ?? [];
  const cancelTrip = useMutation(api.trips.cancelTrip);
  const reassignRider = useMutation(api.trips.reassignRider);

  const [selectedTrip, setSelectedTrip] = useState<Record<string, unknown> | null>(null);
  const [showReassign, setShowReassign] = useState(false);

  const trips = [...activeTrips, ...allTrips.filter((t: Record<string, unknown>) => t.status === "delivered")].slice(0, 50);

  function getColumn(status: string) {
    return trips.filter((t: Record<string, unknown>) => t.status === status);
  }

  async function handleCancel(tripId: Id<"trips">) {
    const ok = await confirm({
      title: "Cancel Trip?",
      message: "This will cancel the delivery and free up the rider. This can't be undone.",
      confirmText: "Cancel Trip",
      destructive: true,
      icon: "close-circle-outline",
    });
    if (!ok) return;
    try {
      await cancelTrip({ tripId });
      setSelectedTrip(null);
      toast.success("Trip cancelled.");
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to cancel trip.");
    }
  }

  async function handleWhatsApp(trip: Record<string, unknown>) {
    const phone = trip.customerPhone as string | null | undefined;
    if (!phone) {
      toast.error("No phone number saved for this customer.");
      return;
    }
    const msg = statusMessage({
      status: trip.status as string,
      customerName: trip.customerName as string | null,
      riderName: trip.riderName as string | null,
      dropoffAddress: trip.dropoffAddress as string | null,
    });
    const ok = await openWhatsApp(phone, msg);
    if (!ok) toast.error("Couldn't open WhatsApp for that number.");
  }

  const elapsed = (ts: number) => {
    const mins = Math.floor((Date.now() - ts) / 60000);
    if (mins < 60) return `${mins}m ago`;
    return `${Math.floor(mins / 60)}h ${mins % 60}m ago`;
  };

  const content = (
    <View style={styles.main}>
      <View style={styles.header}>
        <View>
          <Text style={styles.pageTitle}>Active Trips</Text>
          <Text style={styles.pageSubtitle}>{activeTrips.length} active</Text>
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.board}>
        {COLUMNS.map((status) => {
          const badge = statusBadge(status, t);
          return (
            <View key={status} style={styles.column}>
              <View style={styles.columnHeader}>
                <View style={[styles.colDot, { backgroundColor: badge.text }]} />
                <Text style={styles.columnTitle}>{(STATUS_LABELS as Record<string, string>)[status]}</Text>
                <Text style={styles.columnCount}>{getColumn(status).length}</Text>
              </View>
              <ScrollView style={styles.columnScroll} showsVerticalScrollIndicator={false}>
                {getColumn(status).map((trip: Record<string, unknown>) => (
                  <TouchableOpacity
                    key={trip._id as string}
                    style={styles.tripCard}
                    onPress={() => setSelectedTrip(trip)}
                  >
                    <Text style={styles.tripCustomer}>{trip.customerName as string}</Text>
                    <Text style={styles.tripAddress} numberOfLines={1}>
                      {(trip.pickupAddress as string).substring(0, 26)}
                    </Text>
                    <Text style={styles.tripRider}>
                      {(trip.riderName as string) ?? "Unassigned"}
                    </Text>
                    <Text style={styles.tripTime}>{elapsed(trip._creationTime as number)}</Text>
                  </TouchableOpacity>
                ))}
                {getColumn(status).length === 0 && (
                  <View style={styles.emptyCol}>
                    <Text style={styles.emptyColText}>Empty</Text>
                  </View>
                )}
              </ScrollView>
            </View>
          );
        })}
      </ScrollView>

      <Modal visible={!!selectedTrip} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Trip Details</Text>
              <TouchableOpacity style={styles.closeBtn} onPress={() => setSelectedTrip(null)}>
                <Ionicons name="close" size={18} color={t.text} />
              </TouchableOpacity>
            </View>
            {selectedTrip && (
              <ScrollView showsVerticalScrollIndicator={false}>
                {[
                  { label: "CUSTOMER", value: selectedTrip.customerName as string },
                  { label: "RIDER", value: (selectedTrip.riderName as string) ?? "Unassigned" },
                  { label: "STATUS", value: (STATUS_LABELS as Record<string, string>)[selectedTrip.status as string], color: statusBadge(selectedTrip.status as string, t).text },
                  { label: "PICKUP", value: selectedTrip.pickupAddress as string },
                  { label: "DROPOFF", value: selectedTrip.dropoffAddress as string },
                ].map((row) => (
                  <View key={row.label} style={styles.detailRow}>
                    <Text style={styles.detailLabel}>{row.label}</Text>
                    <Text style={[styles.detailValue, row.color ? { color: row.color } : {}]}>{row.value}</Text>
                  </View>
                ))}
                {(selectedTrip.notesToRider as string | undefined) && (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>NOTES</Text>
                    <Text style={styles.detailValue}>{selectedTrip.notesToRider as string}</Text>
                  </View>
                )}
                {(selectedTrip.customerPhone as string | undefined) && (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>CUSTOMER PHONE</Text>
                    <Text style={styles.detailValue}>{selectedTrip.customerPhone as string}</Text>
                  </View>
                )}
                {(selectedTrip.customerPhone as string | undefined) && (
                  <TouchableOpacity style={styles.whatsappBtn} onPress={() => handleWhatsApp(selectedTrip)}>
                    <Ionicons name="logo-whatsapp" size={18} color="#FFFFFF" />
                    <Text style={styles.whatsappBtnText}>Message Customer on WhatsApp</Text>
                  </TouchableOpacity>
                )}
                <View style={styles.modalActions}>
                  {availableRiders.length > 0 && selectedTrip.status !== "delivered" && selectedTrip.status !== "cancelled" && (
                    <TouchableOpacity style={styles.reassignBtn} onPress={() => setShowReassign(true)}>
                      <Text style={styles.reassignBtnText}>Reassign Rider</Text>
                    </TouchableOpacity>
                  )}
                  {selectedTrip.status !== "delivered" && selectedTrip.status !== "cancelled" && (
                    <TouchableOpacity
                      style={styles.cancelBtn}
                      onPress={() => handleCancel(selectedTrip._id as Id<"trips">)}
                    >
                      <Text style={styles.cancelBtnText}>Cancel Trip</Text>
                    </TouchableOpacity>
                  )}
                </View>
                {showReassign && (
                  <View style={styles.reassignList}>
                    <Text style={styles.reassignTitle}>Select New Rider</Text>
                    {availableRiders.map((r) => (
                      <TouchableOpacity
                        key={r._id}
                        style={styles.reassignItem}
                        onPress={() => {
                          reassignRider({ tripId: selectedTrip._id as Id<"trips">, newRiderId: r._id });
                          setShowReassign(false);
                          setSelectedTrip(null);
                        }}
                      >
                        <Text style={styles.reassignItemText}>{r.name} · {r.vehicleType}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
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
      <OwnerSidebar active="active-trips" />
      {content}
    </View>
  );
}
