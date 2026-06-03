import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  FlatList,
  Modal,
  TextInput,
  Alert,
  useWindowDimensions,
  ActivityIndicator,
} from "react-native";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { Ionicons } from "@expo/vector-icons";
import OwnerSidebar from "../../components/OwnerSidebar";
import { useTheme, type Theme } from "../../lib/theme";

const CURRENCIES = ["USD", "GBP", "EUR", "NGN", "GHS", "KES", "ZAR"];

function createStyles(t: Theme) {
  return StyleSheet.create({
    wrapper: { flex: 1, flexDirection: "row", backgroundColor: t.bg },
    main: { flex: 1, backgroundColor: t.bgSecondary },
    header: {
      backgroundColor: t.bg,
      paddingHorizontal: 20,
      paddingTop: 52,
      paddingBottom: 20,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    pageTitle: { fontSize: 22, fontWeight: "800", color: t.text, letterSpacing: -0.5 },
    pageSubtitle: { fontSize: 13, color: t.textSecondary, marginTop: 2 },
    payBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: t.text,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    payBtnText: { color: t.bg, fontWeight: "700", fontSize: 13 },
    summaryRow: { flexDirection: "row", gap: 12, padding: 16, paddingBottom: 0 },
    summaryCard: {
      flex: 1,
      backgroundColor: t.surface,
      borderRadius: 14,
      padding: 16,
      borderWidth: 1,
      borderColor: t.border,
    },
    summaryIconBox: {
      width: 32,
      height: 32,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 10,
    },
    summaryValue: { fontSize: 22, fontWeight: "800", color: t.text },
    summaryLabel: { fontSize: 11, color: t.textSecondary, marginTop: 3, fontWeight: "500" },
    section: { paddingHorizontal: 16, paddingTop: 20 },
    sectionHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 12,
    },
    sectionTitle: { fontSize: 14, fontWeight: "700", color: t.text },
    sectionCount: { fontSize: 12, color: t.textSecondary },
    paymentCard: {
      backgroundColor: t.surface,
      borderRadius: 14,
      padding: 14,
      marginBottom: 10,
      borderWidth: 1,
      borderColor: t.border,
    },
    paymentCardTop: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginBottom: 10,
    },
    riderAvatar: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: t.bgTertiary,
      alignItems: "center",
      justifyContent: "center",
    },
    riderAvatarText: { fontSize: 15, fontWeight: "800", color: t.text },
    riderName: { fontSize: 14, fontWeight: "700", color: t.text },
    riderVehicle: { fontSize: 12, color: t.textSecondary, marginTop: 1 },
    amountText: { fontSize: 18, fontWeight: "800", color: t.text, marginLeft: "auto" },
    paymentMeta: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: t.border,
    },
    statusPill: { borderRadius: 100, paddingHorizontal: 8, paddingVertical: 3 },
    statusText: { fontSize: 11, fontWeight: "700" },
    paymentNote: { flex: 1, fontSize: 12, color: t.textSecondary },
    paymentDate: { fontSize: 11, color: t.textTertiary },
    emptyState: { alignItems: "center", paddingVertical: 60 },
    emptyText: { color: t.textSecondary, fontSize: 14, marginTop: 12, textAlign: "center" },
    // Modal
    modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
    modalCard: {
      backgroundColor: t.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      padding: 24,
      maxHeight: "90%",
      borderTopWidth: 1,
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderColor: t.border,
    },
    modalHandle: {
      width: 40, height: 4, backgroundColor: t.border,
      borderRadius: 2, alignSelf: "center", marginBottom: 20,
    },
    modalTitle: { fontSize: 20, fontWeight: "800", color: t.text, marginBottom: 6 },
    modalSubtitle: { fontSize: 14, color: t.textSecondary, marginBottom: 20 },
    fieldLabel: { fontSize: 12, fontWeight: "700", color: t.textSecondary, marginBottom: 8, letterSpacing: 0.5 },
    riderPickerBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 14,
      backgroundColor: t.bgSecondary,
      marginBottom: 16,
    },
    riderPickerText: { fontSize: 15, color: t.text },
    riderPickerPlaceholder: { color: t.placeholder },
    riderDropdown: {
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: 12,
      marginTop: -12,
      marginBottom: 16,
      backgroundColor: t.surface,
      overflow: "hidden" as const,
      maxHeight: 200,
    },
    riderDropdownItem: {
      paddingHorizontal: 16,
      paddingVertical: 13,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    riderDropdownItemAvatar: {
      width: 30, height: 30, borderRadius: 15,
      backgroundColor: t.bgTertiary, alignItems: "center", justifyContent: "center",
    },
    riderDropdownItemText: { fontSize: 14, color: t.text, fontWeight: "500" },
    riderDropdownItemSub: { fontSize: 12, color: t.textSecondary },
    amountRow: { flexDirection: "row", gap: 10, marginBottom: 16 },
    amountInput: {
      flex: 1,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 14,
      fontSize: 20,
      fontWeight: "800",
      color: t.text,
      backgroundColor: t.bgSecondary,
    },
    currencyScroll: { flexDirection: "row", gap: 8 },
    currencyBtn: {
      borderRadius: 100,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.bgSecondary,
    },
    currencyBtnActive: { backgroundColor: t.text, borderColor: t.text },
    currencyText: { fontSize: 13, color: t.textSecondary, fontWeight: "600" },
    currencyTextActive: { color: t.bg },
    noteInput: {
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 14,
      color: t.text,
      backgroundColor: t.bgSecondary,
      marginBottom: 16,
      minHeight: 60,
    },
    submitBtn: {
      backgroundColor: t.text,
      borderRadius: 14,
      paddingVertical: 16,
      alignItems: "center",
      flexDirection: "row",
      justifyContent: "center",
      gap: 8,
    },
    submitBtnDisabled: { opacity: 0.4 },
    submitBtnText: { color: t.bg, fontWeight: "700", fontSize: 16 },
    cancelBtn: { alignItems: "center", paddingVertical: 14 },
    cancelBtnText: { color: t.textSecondary, fontSize: 15, fontWeight: "500" },
  });
}

export default function PaymentsScreen() {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);

  const payments = useQuery(api.payments.listByOwner) ?? [];
  const summary = useQuery(api.payments.getSummaryByOwner);
  const riders = useQuery(api.riders.listAll) ?? [];
  const createPayment = useMutation(api.payments.create);

  const [showModal, setShowModal] = useState(false);
  const [selectedRiderId, setSelectedRiderId] = useState<Id<"riders"> | null>(null);
  const [showRiderPicker, setShowRiderPicker] = useState(false);
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const selectedRider = riders.find((r) => r._id === selectedRiderId);

  function openModal(riderId?: Id<"riders">) {
    if (riderId) setSelectedRiderId(riderId);
    setAmount("");
    setNote("");
    setShowModal(true);
  }

  function closeModal() {
    setShowModal(false);
    setSelectedRiderId(null);
    setAmount("");
    setNote("");
    setShowRiderPicker(false);
  }

  async function handleSubmit() {
    if (!selectedRiderId) { Alert.alert("Error", "Please select a rider"); return; }
    const amt = parseFloat(amount);
    if (!amount || isNaN(amt) || amt <= 0) { Alert.alert("Error", "Please enter a valid amount"); return; }
    setSubmitting(true);
    try {
      await createPayment({
        riderId: selectedRiderId,
        amount: amt,
        currency,
        note: note.trim() || undefined,
      });
      Alert.alert("Payment Recorded", `${currency} ${amt.toFixed(2)} sent to ${selectedRider?.name ?? "rider"}`);
      closeModal();
    } catch (e: unknown) {
      Alert.alert("Error", e instanceof Error ? e.message : "Failed to record payment");
    } finally {
      setSubmitting(false);
    }
  }

  const formatAmount = (amt: number, cur: string) =>
    `${cur} ${amt.toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const content = (
    <View style={styles.main}>
      <View style={styles.header}>
        <View>
          <Text style={styles.pageTitle}>Payments</Text>
          <Text style={styles.pageSubtitle}>Rider earnings & payouts</Text>
        </View>
        <TouchableOpacity style={styles.payBtn} onPress={() => openModal()}>
          <Ionicons name="add" size={16} color={t.bg} />
          <Text style={styles.payBtnText}>Pay Rider</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        {summary && (
          <View style={styles.summaryRow}>
            <View style={styles.summaryCard}>
              <View style={[styles.summaryIconBox, { backgroundColor: t.successLight }]}>
                <Ionicons name="checkmark-circle-outline" size={16} color={t.success} />
              </View>
              <Text style={styles.summaryValue}>
                {summary.totalPaid.toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </Text>
              <Text style={styles.summaryLabel}>Total Paid ({summary.paidCount})</Text>
            </View>
            <View style={styles.summaryCard}>
              <View style={[styles.summaryIconBox, { backgroundColor: t.accentLight }]}>
                <Ionicons name="calendar-outline" size={16} color={t.accent} />
              </View>
              <Text style={styles.summaryValue}>
                {summary.thisMonthTotal.toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </Text>
              <Text style={styles.summaryLabel}>This Month</Text>
            </View>
          </View>
        )}

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Payment History</Text>
            <Text style={styles.sectionCount}>{payments.length} records</Text>
          </View>

          {payments.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="wallet-outline" size={40} color={t.textTertiary} />
              <Text style={styles.emptyText}>No payments yet.{"\n"}Tap "Pay Rider" to record a payout.</Text>
            </View>
          ) : (
            payments.map((p) => (
              <View key={p._id} style={styles.paymentCard}>
                <View style={styles.paymentCardTop}>
                  <View style={styles.riderAvatar}>
                    <Text style={styles.riderAvatarText}>{p.riderName.charAt(0).toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.riderName}>{p.riderName}</Text>
                    <Text style={styles.riderVehicle}>{p.riderVehicle}</Text>
                  </View>
                  <Text style={styles.amountText}>{formatAmount(p.amount, p.currency)}</Text>
                </View>
                <View style={styles.paymentMeta}>
                  <View style={[styles.statusPill, { backgroundColor: p.status === "paid" ? t.successLight : t.warningLight }]}>
                    <Text style={[styles.statusText, { color: p.status === "paid" ? t.success : t.warning }]}>
                      {p.status.toUpperCase()}
                    </Text>
                  </View>
                  {p.note && <Text style={styles.paymentNote} numberOfLines={1}>{p.note}</Text>}
                  <Text style={styles.paymentDate}>
                    {new Date(p._creationTime).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      <Modal visible={showModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Pay a Rider</Text>
            <Text style={styles.modalSubtitle}>Record a payment from your fleet account</Text>

            <Text style={styles.fieldLabel}>RIDER</Text>
            <TouchableOpacity
              style={styles.riderPickerBtn}
              onPress={() => setShowRiderPicker(!showRiderPicker)}
            >
              <Text style={[styles.riderPickerText, !selectedRider && styles.riderPickerPlaceholder]}>
                {selectedRider ? `${selectedRider.name} · ${selectedRider.vehicleType}` : "Select a rider..."}
              </Text>
              <Ionicons name={showRiderPicker ? "chevron-up" : "chevron-down"} size={16} color={t.textSecondary} />
            </TouchableOpacity>

            {showRiderPicker && (
              <View style={styles.riderDropdown}>
                {riders.filter((r) => r.isActive).map((r) => (
                  <TouchableOpacity
                    key={r._id}
                    style={styles.riderDropdownItem}
                    onPress={() => { setSelectedRiderId(r._id); setShowRiderPicker(false); }}
                  >
                    <View style={styles.riderDropdownItemAvatar}>
                      <Text style={{ fontSize: 13, fontWeight: "700", color: t.text }}>
                        {r.name.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <View>
                      <Text style={styles.riderDropdownItemText}>{r.name}</Text>
                      <Text style={styles.riderDropdownItemSub}>{r.vehicleType} · {r.licensePlate}</Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <Text style={styles.fieldLabel}>CURRENCY</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
              <View style={styles.currencyScroll}>
                {CURRENCIES.map((c) => (
                  <TouchableOpacity
                    key={c}
                    style={[styles.currencyBtn, currency === c && styles.currencyBtnActive]}
                    onPress={() => setCurrency(c)}
                  >
                    <Text style={[styles.currencyText, currency === c && styles.currencyTextActive]}>{c}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>

            <Text style={styles.fieldLabel}>AMOUNT</Text>
            <TextInput
              style={styles.amountInput}
              placeholder="0.00"
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
              placeholderTextColor={t.placeholder}
            />

            <Text style={styles.fieldLabel}>NOTE (OPTIONAL)</Text>
            <TextInput
              style={styles.noteInput}
              placeholder="e.g. Weekly earnings, Trip bonus..."
              value={note}
              onChangeText={setNote}
              multiline
              placeholderTextColor={t.placeholder}
            />

            <TouchableOpacity
              style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
              onPress={handleSubmit}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color={t.bg} />
              ) : (
                <>
                  <Ionicons name="send-outline" size={18} color={t.bg} />
                  <Text style={styles.submitBtnText}>Record Payment</Text>
                </>
              )}
            </TouchableOpacity>
            <TouchableOpacity style={styles.cancelBtn} onPress={closeModal}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );

  if (isMobile) return content;
  return (
    <View style={styles.wrapper}>
      <OwnerSidebar active="payments" />
      {content}
    </View>
  );
}
