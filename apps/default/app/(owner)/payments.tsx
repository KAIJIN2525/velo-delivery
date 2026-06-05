import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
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
import { useRouter } from "expo-router";
import OwnerSidebar from "../../components/OwnerSidebar";
import { useTheme, type Theme } from "../../lib/theme";

const RATE_PER_DELIVERY = 15; // estimated $ per delivery for display
const CURRENCIES = ["NGN", "USD", "GBP", "EUR", "GHS", "KES"];
const NAIRA = "₦";

// ─── Helpers ─────────────────────────────────────────────────────────────────
const AVATAR_COLORS = ["#1A2A3A", "#2A1A3A", "#1A3A2A", "#3A2A1A", "#1A1A3A", "#2A2A1A"];
function avatarColor(name: string) { return AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length]; }
function initials(name: string) { return name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2); }
function riderId(id: string) { return `#RID-${id.slice(-4).toUpperCase()}`; }
function batchId(id: string) { return `#SET-${id.slice(-6).toUpperCase()}`; }
function nextFriday() {
  const d = new Date();
  d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7 || 7));
  return d.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
}
function fmt(amount: number, currency = "USD") {
  return `${currency} ${amount.toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function createStyles(t: Theme) {
  const isLight = t.bg === "#FFFFFF";
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: t.bgSecondary },
    wrapper: { flex: 1, flexDirection: "row" },
    main: { flex: 1, backgroundColor: t.bgSecondary },

    // Top bar
    topBar: {
      backgroundColor: "#000000",
      flexDirection: "row", justifyContent: "space-between", alignItems: "center",
      paddingHorizontal: 20, paddingTop: 52, paddingBottom: 16,
    },
    topBarLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
    topBarTitle: { color: "#FFFFFF", fontSize: 18, fontWeight: "700" },
    topBarAvatar: {
      width: 36, height: 36, borderRadius: 18,
      backgroundColor: "rgba(255,255,255,0.15)",
      alignItems: "center", justifyContent: "center",
    },

    // Hero card
    heroCard: {
      margin: 16, borderRadius: 18,
      backgroundColor: isLight ? "#EDE8DF" : "#1A1A1A",
      padding: 22,
      borderWidth: 1, borderColor: isLight ? "#DDD6CC" : "#2D2D2D",
      overflow: "hidden",
    },
    heroLabel: { fontSize: 11, fontWeight: "700", color: isLight ? "#8B7355" : "#9CA3AF", letterSpacing: 0.8, marginBottom: 10 },
    heroAmountRow: { flexDirection: "row", alignItems: "flex-end", gap: 6, marginBottom: 20 },
    heroAmount: { fontSize: 36, fontWeight: "900", color: t.text, letterSpacing: -1 },
    heroCurrency: { fontSize: 13, fontWeight: "600", color: t.textSecondary, marginBottom: 5 },
    heroPayBtn: {
      backgroundColor: "#000000", borderRadius: 12,
      paddingVertical: 14, alignItems: "center",
      flexDirection: "row", justifyContent: "center", gap: 8,
      marginBottom: 10,
    },
    heroPayBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },
    heroExportBtn: {
      backgroundColor: "transparent",
      borderRadius: 12, borderWidth: 1,
      borderColor: isLight ? "#C8BEB0" : "#3D3D3D",
      paddingVertical: 13, alignItems: "center",
      flexDirection: "row", justifyContent: "center", gap: 8,
    },
    heroExportBtnText: { color: t.text, fontWeight: "600", fontSize: 14 },

    // Info cards row
    infoRow: { flexDirection: "row", marginHorizontal: 16, gap: 12, marginBottom: 12 },
    infoCard: {
      flex: 1, backgroundColor: t.surface, borderRadius: 14, padding: 16,
      borderWidth: 1, borderColor: t.border,
    },
    infoCardLabel: { fontSize: 12, color: t.textSecondary, marginBottom: 6 },
    infoCardValue: { fontSize: 26, fontWeight: "800", color: t.text, marginBottom: 10 },
    progressBg: { height: 4, backgroundColor: t.bgTertiary, borderRadius: 2, overflow: "hidden" },
    progressFill: { height: 4, backgroundColor: t.text, borderRadius: 2 },
    infoCardSub: { fontSize: 12, color: t.textSecondary, marginTop: 4 },

    // Section header
    sectionRow: {
      flexDirection: "row", justifyContent: "space-between", alignItems: "center",
      paddingHorizontal: 16, marginTop: 20, marginBottom: 12,
    },
    sectionTitle: { fontSize: 18, fontWeight: "800", color: t.text },
    sectionAction: { flexDirection: "row", alignItems: "center", gap: 4 },
    sectionActionText: { fontSize: 13, color: t.textSecondary, fontWeight: "500" },

    // Pending settlement cards
    settlementCard: {
      backgroundColor: t.surface, marginHorizontal: 16, marginBottom: 10,
      borderRadius: 14, padding: 16,
      borderWidth: 1, borderColor: t.border,
      flexDirection: "row", alignItems: "center", gap: 12,
    },
    settleAvatar: {
      width: 46, height: 46, borderRadius: 10,
      alignItems: "center", justifyContent: "center",
    },
    settleAvatarText: { fontSize: 15, fontWeight: "800", color: "#FFFFFF" },
    settleInfo: { flex: 1 },
    settleName: { fontSize: 14, fontWeight: "700", color: t.text },
    settleId: { fontSize: 12, color: t.textSecondary, marginTop: 1 },
    settleDeliveries: { fontSize: 12, color: t.textSecondary },
    settleRight: { alignItems: "flex-end", gap: 8 },
    settleAmount: { fontSize: 15, fontWeight: "800", color: t.text },
    settleAmountLabel: { fontSize: 9, fontWeight: "700", color: t.textTertiary, letterSpacing: 0.5 },
    settlePayBtn: {
      backgroundColor: "#000000", borderRadius: 8,
      paddingHorizontal: 16, paddingVertical: 8,
    },
    settlePayBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },

    // History table
    historyTable: {
      backgroundColor: t.surface, marginHorizontal: 16,
      borderRadius: 14, overflow: "hidden",
      borderWidth: 1, borderColor: t.border,
    },
    historyHeader: {
      flexDirection: "row", backgroundColor: t.bgTertiary,
      paddingHorizontal: 14, paddingVertical: 10,
      borderBottomWidth: 1, borderBottomColor: t.border,
    },
    historyHeaderText: { fontSize: 10, fontWeight: "800", color: t.textSecondary, letterSpacing: 0.5 },
    historyRow: {
      flexDirection: "row", paddingHorizontal: 14, paddingVertical: 13,
      borderBottomWidth: 1, borderBottomColor: t.border,
    },
    historyRowLast: { borderBottomWidth: 0 },
    historyCell: { fontSize: 13, color: t.text, fontWeight: "500" },
    historyCellSub: { fontSize: 11, color: t.textSecondary, marginTop: 1 },
    colBatch: { flex: 1.2 },
    colDate: { flex: 1 },
    colCount: { flex: 0.9 },
    colAmount: { flex: 0.9, alignItems: "flex-end" },

    // Empty
    emptyText: { color: t.textSecondary, fontSize: 13, textAlign: "center", paddingVertical: 20 },

    // Pay modal
    modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
    modalCard: {
      backgroundColor: t.surface,
      borderTopLeftRadius: 24, borderTopRightRadius: 24,
      padding: 24,
      borderTopWidth: 1, borderLeftWidth: 1, borderRightWidth: 1, borderColor: t.border,
    },
    modalHandle: { width: 40, height: 4, backgroundColor: t.border, borderRadius: 2, alignSelf: "center", marginBottom: 20 },
    modalTitle: { fontSize: 20, fontWeight: "800", color: t.text, marginBottom: 4 },
    modalRiderName: { fontSize: 15, fontWeight: "600", color: t.accent, marginBottom: 20 },
    fieldLabel: { fontSize: 11, fontWeight: "700", color: t.textSecondary, letterSpacing: 0.4, marginBottom: 8 },
    currencyRow: { flexDirection: "row" as const, gap: 8, marginBottom: 16 },
    currencyBtn: { borderRadius: 100, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 1, borderColor: t.border, backgroundColor: t.bgSecondary },
    currencyBtnActive: { backgroundColor: t.text, borderColor: t.text },
    currencyText: { fontSize: 12, color: t.textSecondary, fontWeight: "600" },
    currencyTextActive: { color: t.bg },
    amountInput: { borderWidth: 1, borderColor: t.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 14, fontSize: 28, fontWeight: "800", color: t.text, backgroundColor: t.bgSecondary, marginBottom: 16, textAlign: "center" as const },
    noteInput: { borderWidth: 1, borderColor: t.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: t.text, backgroundColor: t.bgSecondary, marginBottom: 16 },
    primaryBtn: { backgroundColor: t.text, borderRadius: 12, paddingVertical: 15, alignItems: "center" },
    primaryBtnText: { color: t.bg, fontWeight: "700", fontSize: 15 },
    cancelBtn: { alignItems: "center", paddingVertical: 12 },
    cancelBtnText: { color: t.textSecondary, fontWeight: "500", fontSize: 14 },
  });
}

export default function PaymentsScreen() {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const router = useRouter();

  const riders      = useQuery(api.riders.listAll) ?? [];
  const paymentList = useQuery(api.payments.listByOwner) ?? [];
  const summary     = useQuery(api.payments.getSummaryByOwner);
  const createPayment = useMutation(api.payments.create);

  const [payTarget, setPayTarget] = useState<{ id: Id<"riders">; name: string; amount: number } | null>(null);
  const [currency, setCurrency] = useState("NGN");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [paying, setPaying] = useState(false);

  // Riders who need settlement (active, have deliveries)
  const pendingRiders = riders.filter((r) => r.isActive && r.totalDeliveries > 0);

  // Total pending estimate
  const totalPendingEst = pendingRiders.reduce((s, r) => s + r.totalDeliveries * RATE_PER_DELIVERY, 0) - (summary?.totalPaid ?? 0);
  const displayTotal = Math.max(totalPendingEst, 0);

  // Active rider ratio for progress bar
  const activeRiders = riders.filter((r) => r.isActive && r.status !== "offline");
  const activeRatio = riders.length > 0 ? activeRiders.length / riders.length : 0;

  function openPay(rider: (typeof riders)[0]) {
    const est = (rider.totalDeliveries * RATE_PER_DELIVERY).toFixed(2);
    setPayTarget({ id: rider._id, name: rider.name, amount: parseFloat(est) });
    setAmount(est);
    setNote("");
  }

  async function handlePay() {
    if (!payTarget) return;
    const amt = parseFloat(amount);
    if (!amount || isNaN(amt) || amt <= 0) { Alert.alert("Error", "Enter a valid amount"); return; }
    setPaying(true);
    try {
      await createPayment({ riderId: payTarget.id, amount: amt, currency, note: note.trim() || undefined });
      Alert.alert("Payment Recorded", `${currency} ${amt.toFixed(2)} sent to ${payTarget.name}`);
      setPayTarget(null); setAmount(""); setNote("");
    } catch (e: unknown) {
      Alert.alert("Error", e instanceof Error ? e.message : "Failed to record payment");
    } finally { setPaying(false); }
  }

  function handlePayAll() {
    if (pendingRiders.length === 0) { Alert.alert("No pending settlements", "All riders are up to date."); return; }
    Alert.alert(
      "Pay All Riders",
      `This will open individual payment dialogs for ${pendingRiders.length} riders. Continue?`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Continue", onPress: () => { if (pendingRiders[0]) openPay(pendingRiders[0]); } },
      ]
    );
  }

  const content = (
    <View style={styles.main}>
      {/* Top bar */}
      <View style={styles.topBar}>
        <View style={styles.topBarLeft}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center", marginRight: 4 }}
          >
            <Ionicons name="chevron-back" size={18} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.topBarTitle}>Payments</Text>
        </View>
        <TouchableOpacity style={styles.topBarAvatar} onPress={() => router.push("/(owner)/profile")}>
          <Ionicons name="person-outline" size={16} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        {/* ── Hero card ── */}
        <View style={styles.heroCard}>
          <Text style={styles.heroLabel}>TOTAL PENDING PAYOUTS</Text>
          <View style={styles.heroAmountRow}>
            <Text style={styles.heroAmount}>{NAIRA}{displayTotal.toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
            <Text style={styles.heroCurrency}>NGN</Text>
          </View>
          <TouchableOpacity style={styles.heroPayBtn} onPress={handlePayAll}>
            <Ionicons name="cash-outline" size={18} color="#FFFFFF" />
            <Text style={styles.heroPayBtnText}>Pay All Riders</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.heroExportBtn}
            onPress={() => Alert.alert("Export Report", "Report export coming soon.")}
          >
            <Ionicons name="download-outline" size={16} color={t.text} />
            <Text style={styles.heroExportBtnText}>Export Report</Text>
          </TouchableOpacity>
        </View>

        {/* ── Info cards ── */}
        <View style={styles.infoRow}>
          <View style={styles.infoCard}>
            <Text style={styles.infoCardLabel}>Active Riders</Text>
            <Text style={styles.infoCardValue}>{activeRiders.length}</Text>
            <View style={styles.progressBg}>
              <View style={[styles.progressFill, { width: `${activeRatio * 100}%` as unknown as number }]} />
            </View>
          </View>
          <View style={styles.infoCard}>
            <Text style={styles.infoCardLabel}>Settlement Cycle</Text>
            <Text style={[styles.infoCardValue, { fontSize: 22 }]}>Weekly</Text>
            <Text style={styles.infoCardSub}>Next: {nextFriday()}</Text>
          </View>
        </View>

        {/* ── Pending Settlements ── */}
        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>Pending Settlements</Text>
          <View style={styles.sectionAction}>
            <Ionicons name="filter-outline" size={14} color={t.textSecondary} />
            <Text style={styles.sectionActionText}>Filter by status</Text>
          </View>
        </View>

        {pendingRiders.length === 0 ? (
          <Text style={styles.emptyText}>All riders are up to date</Text>
        ) : (
          pendingRiders.map((rider) => {
            const grossEst = rider.totalDeliveries * RATE_PER_DELIVERY;
            return (
              <View key={rider._id} style={styles.settlementCard}>
                <View style={[styles.settleAvatar, { backgroundColor: avatarColor(rider.name) }]}>
                  <Text style={styles.settleAvatarText}>{initials(rider.name)}</Text>
                </View>
                <View style={styles.settleInfo}>
                  <Text style={styles.settleName}>{rider.name}</Text>
                  <Text style={styles.settleId}>ID: {riderId(rider._id)}</Text>
                  <Text style={styles.settleDeliveries}>• {rider.totalDeliveries} Deliveries</Text>
                </View>
                <View style={styles.settleRight}>
                  <View>
                    <Text style={styles.settleAmount}>{NAIRA}{grossEst.toFixed(2)}</Text>
                    <Text style={styles.settleAmountLabel}>GROSS EARNING</Text>
                  </View>
                  <TouchableOpacity style={styles.settlePayBtn} onPress={() => openPay(rider)}>
                    <Text style={styles.settlePayBtnText}>Pay</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}

        {/* ── Settlement History ── */}
        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>Settlement History</Text>
          <TouchableOpacity style={styles.sectionAction}>
            <Text style={styles.sectionActionText}>View All History</Text>
            <Ionicons name="arrow-forward" size={13} color={t.textSecondary} />
          </TouchableOpacity>
        </View>

        <View style={styles.historyTable}>
          {/* Header */}
          <View style={styles.historyHeader}>
            <Text style={[styles.historyHeaderText, styles.colBatch]}>BATCH ID</Text>
            <Text style={[styles.historyHeaderText, styles.colDate]}>DATE</Text>
            <Text style={[styles.historyHeaderText, styles.colCount]}>RIDERS</Text>
            <View style={styles.colAmount}>
              <Text style={styles.historyHeaderText}>AMOUNT</Text>
            </View>
          </View>

          {paymentList.length === 0 ? (
            <Text style={[styles.emptyText, { paddingHorizontal: 14 }]}>No payment history yet</Text>
          ) : (
            paymentList.slice(0, 8).map((p, i) => {
              const isLast = i === Math.min(paymentList.length, 8) - 1;
              const date = new Date(p._creationTime);
              return (
                <View key={p._id} style={[styles.historyRow, isLast && styles.historyRowLast]}>
                  <View style={styles.colBatch}>
                    <Text style={styles.historyCell}>{batchId(p._id)}</Text>
                  </View>
                  <View style={styles.colDate}>
                    <Text style={styles.historyCell}>
                      {date.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    </Text>
                    <Text style={styles.historyCellSub}>{date.getFullYear()}</Text>
                  </View>
                  <View style={styles.colCount}>
                    <Text style={styles.historyCell}>{p.riderName.split(" ")[0]}</Text>
                  </View>
                  <View style={styles.colAmount}>
                    <Text style={[styles.historyCell, { textAlign: "right" }]}>
                      {NAIRA}{p.amount.toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </Text>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* ── Pay modal ── */}
      <Modal visible={!!payTarget} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Pay Rider</Text>
            <Text style={styles.modalRiderName}>{payTarget?.name}</Text>

            <Text style={styles.fieldLabel}>CURRENCY</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
              <View style={styles.currencyRow}>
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
              autoFocus
            />

            <Text style={styles.fieldLabel}>NOTE (OPTIONAL)</Text>
            <TextInput
              style={styles.noteInput}
              placeholder="Weekly earnings, bonus..."
              value={note}
              onChangeText={setNote}
              placeholderTextColor={t.placeholder}
            />

            <TouchableOpacity
              style={[styles.primaryBtn, paying && { opacity: 0.5 }]}
              onPress={handlePay}
              disabled={paying}
            >
              {paying ? (
                <ActivityIndicator color={t.bg} />
              ) : (
                <Text style={styles.primaryBtnText}>Record Payment</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity style={styles.cancelBtn} onPress={() => setPayTarget(null)}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );

  if (!isMobile) {
    return (
      <View style={styles.wrapper}>
        <OwnerSidebar active="payments" />
        {content}
      </View>
    );
  }

  return content;
}
