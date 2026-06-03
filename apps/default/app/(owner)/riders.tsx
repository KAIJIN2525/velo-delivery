import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  useWindowDimensions,
  Modal,
  TextInput,
  Platform,
  Share,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { Ionicons } from "@expo/vector-icons";
import OwnerSidebar from "../../components/OwnerSidebar";
import { useTheme, statusBadge, type Theme } from "../../lib/theme";

const PAY_CURRENCIES = ["USD", "GBP", "EUR", "NGN", "GHS", "KES", "ZAR"];

function createStyles(t: Theme) {
  return StyleSheet.create({
    wrapper: { flex: 1, flexDirection: "row", backgroundColor: t.bg },
    main: { flex: 1, backgroundColor: t.bgSecondary },
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      padding: 20,
      paddingTop: 52,
      backgroundColor: t.bg,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
    },
    pageTitle: { fontSize: 22, fontWeight: "800", color: t.text, letterSpacing: -0.5 },
    pageSubtitle: { fontSize: 13, color: t.textSecondary, marginTop: 2 },
    addBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: t.text,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    addBtnText: { color: t.bg, fontWeight: "700", fontSize: 13 },
    listContent: { padding: 16, gap: 10 },
    invitesSection: { marginBottom: 8 },
    sectionLabel: {
      fontSize: 11,
      fontWeight: "700",
      color: t.textSecondary,
      letterSpacing: 0.6,
      marginBottom: 8,
    },
    inviteRow: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: t.surface,
      borderRadius: 12,
      padding: 14,
      marginBottom: 8,
      gap: 8,
      borderWidth: 1,
      borderColor: t.border,
    },
    inviteCode: { fontSize: 16, fontWeight: "800", letterSpacing: 2, color: t.text },
    inviteMeta: { fontSize: 12, color: t.textSecondary, marginTop: 2 },
    inviteActionBtn: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 8,
      backgroundColor: t.bgTertiary,
    },
    inviteActionText: { fontSize: 12, fontWeight: "600", color: t.text },
    inviteRevokeBtn: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 8,
      backgroundColor: t.dangerLight,
    },
    inviteRevokeText: { fontSize: 12, fontWeight: "600", color: t.danger },
    card: {
      backgroundColor: t.surface,
      borderRadius: 14,
      padding: 16,
      borderWidth: 1,
      borderColor: t.border,
    },
    cardInactive: { opacity: 0.5 },
    cardHeader: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14 },
    avatarCircle: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: t.bgTertiary,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarText: { fontSize: 17, fontWeight: "800", color: t.text },
    riderName: { flex: 1, fontSize: 15, fontWeight: "700", color: t.text },
    riderPhone: { fontSize: 12, color: t.textSecondary, marginTop: 2 },
    statusPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 100,
    },
    statusDot: { width: 6, height: 6, borderRadius: 3 },
    statusText: { fontSize: 11, fontWeight: "700" },
    metaGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginBottom: 14 },
    metaItem: { minWidth: 70 },
    metaLabel: { fontSize: 11, color: t.textSecondary, marginBottom: 3, fontWeight: "500" },
    metaValue: { fontSize: 13, fontWeight: "700", color: t.text },
    actions: { flexDirection: "row", gap: 8 },
    actionBtn: { flex: 1, borderRadius: 10, paddingVertical: 9, alignItems: "center", borderWidth: 1, borderColor: t.border, backgroundColor: t.bgSecondary },
    actionBtnDanger: { borderRadius: 10, paddingVertical: 9, paddingHorizontal: 16, backgroundColor: t.dangerLight, alignItems: "center" },
    actionBtnText: { fontSize: 13, fontWeight: "600", color: t.text },
    actionBtnDangerText: { fontSize: 13, fontWeight: "600", color: t.danger },
    emptyState: { alignItems: "center", paddingVertical: 60 },
    emptyText: { color: t.textSecondary, fontSize: 14, textAlign: "center", maxWidth: 260, marginTop: 12 },
    modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", alignItems: "center", padding: 24 },
    modalCard: {
      backgroundColor: t.surface,
      borderRadius: 20,
      padding: 24,
      width: "100%",
      maxWidth: 360,
      borderWidth: 1,
      borderColor: t.border,
    },
    modalTitle: { fontSize: 18, fontWeight: "800", color: t.text, marginBottom: 8 },
    modalBody: { fontSize: 14, color: t.textSecondary, lineHeight: 20, marginBottom: 20 },
    modalInput: {
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: 12,
      padding: 14,
      fontSize: 14,
      color: t.text,
      marginBottom: 12,
      backgroundColor: t.bgSecondary,
    },
    codeBox: {
      backgroundColor: t.bgTertiary,
      borderRadius: 14,
      paddingVertical: 24,
      alignItems: "center",
      marginBottom: 16,
      borderWidth: 1,
      borderColor: t.border,
    },
    codeText: { fontSize: 34, fontWeight: "900", letterSpacing: 8, color: t.text },
    codeHint: { fontSize: 12, color: t.textSecondary, marginTop: 8 },
    // Pay modal
    payModalTitle: { fontSize: 18, fontWeight: "800", color: t.text, marginBottom: 4 },
    payModalSubtitle: { fontSize: 14, color: t.textSecondary, marginBottom: 20 },
    payRiderName: { fontSize: 15, fontWeight: "700", color: t.accent, marginBottom: 20 },
    payFieldLabel: { fontSize: 12, fontWeight: "700", color: t.textSecondary, marginBottom: 8, letterSpacing: 0.4 },
    payCurrencyRow: { flexDirection: "row" as const, gap: 8, marginBottom: 16 },
    payCurrencyBtn: { borderRadius: 100, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 1, borderColor: t.border, backgroundColor: t.bgSecondary },
    payCurrencyBtnActive: { backgroundColor: t.text, borderColor: t.text },
    payCurrencyText: { fontSize: 12, color: t.textSecondary, fontWeight: "600" },
    payCurrencyTextActive: { color: t.bg },
    payAmountInput: { borderWidth: 1, borderColor: t.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 14, fontSize: 22, fontWeight: "800", color: t.text, backgroundColor: t.bgSecondary, marginBottom: 16, textAlign: "center" as const },
    payNoteInput: { borderWidth: 1, borderColor: t.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: t.text, backgroundColor: t.bgSecondary, marginBottom: 16 },
    modalActionsRow: { flexDirection: "row", gap: 10, marginBottom: 12 },
    modalSecondaryBtn: {
      flex: 1,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: 12,
      paddingVertical: 12,
      alignItems: "center",
      backgroundColor: t.bgSecondary,
    },
    modalSecondaryText: { color: t.text, fontWeight: "600", fontSize: 14 },
    modalPrimaryBtn: {
      backgroundColor: t.text,
      borderRadius: 12,
      paddingVertical: 14,
      alignItems: "center",
    },
    modalPrimaryText: { color: t.bg, fontWeight: "700", fontSize: 14 },
    modalCancelBtn: { alignItems: "center", paddingVertical: 12, marginTop: 4 },
    modalCancelText: { color: t.textSecondary, fontWeight: "500", fontSize: 14 },
  });
}

export default function RidersScreen() {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);

  const riders = useQuery(api.riders.listAll) ?? [];
  const invites = useQuery(api.fleet.listMyInvites) ?? [];
  const toggleActive = useMutation(api.riders.toggleActive);
  const deleteRider = useMutation(api.riders.deleteRider);
  const createInvite = useMutation(api.fleet.createInvite);
  const revokeInvite = useMutation(api.fleet.revokeInvite);
  const createPayment = useMutation(api.payments.create);
  const [showInvite, setShowInvite] = useState(false);
  const [inviteeName, setInviteeName] = useState("");
  const [inviteePhone, setInviteePhone] = useState("");
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [payRider, setPayRider] = useState<{ id: Id<"riders">; name: string } | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payCurrency, setPayCurrency] = useState("USD");
  const [payNote, setPayNote] = useState("");
  const [paying, setPaying] = useState(false);

  const pendingInvites = invites.filter((i) => i.status === "pending");

  async function handleCreateInvite() {
    setCreating(true);
    try {
      const code = await createInvite({
        inviteeName: inviteeName.trim() || undefined,
        inviteePhone: inviteePhone.trim() || undefined,
      });
      setGeneratedCode(code);
      setInviteeName("");
      setInviteePhone("");
    } catch (e: unknown) {
      Alert.alert("Error", e instanceof Error ? e.message : "Failed to create invite");
    } finally {
      setCreating(false);
    }
  }

  async function handleCopyCode(code: string) {
    await Clipboard.setStringAsync(code);
    if (Platform.OS !== "web") Alert.alert("Copied", `Code ${code} copied`);
  }

  async function handleShareCode(code: string) {
    const message = `Join my delivery fleet on Nexus! Sign up as a Rider and enter invite code: ${code}`;
    if (Platform.OS === "web") { await handleCopyCode(code); return; }
    try { await Share.share({ message }); } catch { /* cancelled */ }
  }

  function closeInviteModal() {
    setShowInvite(false);
    setGeneratedCode(null);
    setInviteeName("");
    setInviteePhone("");
  }

  async function handlePay() {
    if (!payRider) return;
    const amt = parseFloat(payAmount);
    if (!payAmount || isNaN(amt) || amt <= 0) {
      Alert.alert("Error", "Please enter a valid amount");
      return;
    }
    setPaying(true);
    try {
      await createPayment({ riderId: payRider.id, amount: amt, currency: payCurrency, note: payNote.trim() || undefined });
      Alert.alert("Payment Recorded", `${payCurrency} ${amt.toFixed(2)} sent to ${payRider.name}`);
      setPayRider(null);
      setPayAmount("");
      setPayNote("");
    } catch (e: unknown) {
      Alert.alert("Error", e instanceof Error ? e.message : "Failed to record payment");
    } finally {
      setPaying(false);
    }
  }

  const content = (
    <View style={styles.main}>
      <View style={styles.header}>
        <View>
          <Text style={styles.pageTitle}>Riders</Text>
          <Text style={styles.pageSubtitle}>{riders.length} riders · {pendingInvites.length} pending</Text>
        </View>
        <TouchableOpacity style={styles.addBtn} onPress={() => setShowInvite(true)}>
          <Ionicons name="add" size={16} color={t.bg} />
          <Text style={styles.addBtnText}>Invite Rider</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={riders}
        keyExtractor={(r) => r._id}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          pendingInvites.length > 0 ? (
            <View style={styles.invitesSection}>
              <Text style={styles.sectionLabel}>PENDING INVITES</Text>
              {pendingInvites.map((inv) => (
                <View key={inv._id} style={styles.inviteRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.inviteCode}>{inv.code}</Text>
                    <Text style={styles.inviteMeta}>
                      {inv.inviteeName ?? "Unnamed"}{inv.inviteePhone ? ` · ${inv.inviteePhone}` : ""}
                    </Text>
                  </View>
                  <TouchableOpacity style={styles.inviteActionBtn} onPress={() => handleShareCode(inv.code)}>
                    <Text style={styles.inviteActionText}>Share</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.inviteActionBtn} onPress={() => handleCopyCode(inv.code)}>
                    <Text style={styles.inviteActionText}>Copy</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.inviteRevokeBtn} onPress={() => {
                    Alert.alert("Revoke Invite", "This code will no longer work.", [
                      { text: "Cancel", style: "cancel" },
                      { text: "Revoke", style: "destructive", onPress: () => revokeInvite({ inviteId: inv._id }) },
                    ]);
                  }}>
                    <Text style={styles.inviteRevokeText}>Revoke</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          ) : null
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="bicycle-outline" size={40} color={t.textTertiary} />
            <Text style={styles.emptyText}>No riders yet. Tap "Invite Rider" to generate a code and add someone to your fleet.</Text>
          </View>
        }
        renderItem={({ item: rider }) => {
          const badge = statusBadge(rider.status, t);
          return (
            <View style={[styles.card, !rider.isActive && styles.cardInactive]}>
              <View style={styles.cardHeader}>
                <View style={styles.avatarCircle}>
                  <Text style={styles.avatarText}>{rider.name.charAt(0).toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.riderName}>{rider.name}</Text>
                  <Text style={styles.riderPhone}>{rider.phone}</Text>
                </View>
                <View style={[styles.statusPill, { backgroundColor: badge.bg }]}>
                  <View style={[styles.statusDot, { backgroundColor: badge.text }]} />
                  <Text style={[styles.statusText, { color: badge.text }]}>{rider.status.toUpperCase()}</Text>
                </View>
              </View>
              <View style={styles.metaGrid}>
                {[
                  { label: "Vehicle", value: rider.vehicleType },
                  { label: "Plate", value: rider.licensePlate },
                  { label: "Rating", value: `★ ${rider.rating.toFixed(1)}` },
                  { label: "Deliveries", value: String(rider.totalDeliveries) },
                ].map((m) => (
                  <View key={m.label} style={styles.metaItem}>
                    <Text style={styles.metaLabel}>{m.label}</Text>
                    <Text style={styles.metaValue}>{m.value}</Text>
                  </View>
                ))}
              </View>
              <View style={styles.actions}>
                <TouchableOpacity
                  style={[styles.actionBtn, { flexDirection: "row", gap: 4 }]}
                  onPress={() => { setPayRider({ id: rider._id, name: rider.name }); setPayAmount(""); setPayNote(""); }}
                >
                  <Ionicons name="wallet-outline" size={14} color={t.text} />
                  <Text style={styles.actionBtnText}>Pay</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={() => toggleActive({ riderId: rider._id, isActive: !rider.isActive })}
                >
                  <Text style={styles.actionBtnText}>{rider.isActive ? "Deactivate" : "Activate"}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.actionBtnDanger}
                  onPress={() => Alert.alert("Remove Rider", `Remove ${rider.name}?`, [
                    { text: "Cancel", style: "cancel" },
                    { text: "Remove", style: "destructive", onPress: () => deleteRider({ riderId: rider._id }) },
                  ])}
                >
                  <Text style={styles.actionBtnDangerText}>Remove</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />

      {/* Quick Pay Modal */}
      <Modal visible={!!payRider} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.payModalTitle}>Pay Rider</Text>
            <Text style={styles.payRiderName}>{payRider?.name}</Text>
            <Text style={styles.payFieldLabel}>CURRENCY</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
              <View style={styles.payCurrencyRow}>
                {PAY_CURRENCIES.map((c) => (
                  <TouchableOpacity
                    key={c}
                    style={[styles.payCurrencyBtn, payCurrency === c && styles.payCurrencyBtnActive]}
                    onPress={() => setPayCurrency(c)}
                  >
                    <Text style={[styles.payCurrencyText, payCurrency === c && styles.payCurrencyTextActive]}>{c}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
            <Text style={styles.payFieldLabel}>AMOUNT</Text>
            <TextInput
              style={styles.payAmountInput}
              placeholder="0.00"
              value={payAmount}
              onChangeText={setPayAmount}
              keyboardType="decimal-pad"
              placeholderTextColor={t.placeholder}
              autoFocus
            />
            <Text style={styles.payFieldLabel}>NOTE (OPTIONAL)</Text>
            <TextInput
              style={styles.payNoteInput}
              placeholder="Weekly earnings, trip bonus..."
              value={payNote}
              onChangeText={setPayNote}
              placeholderTextColor={t.placeholder}
            />
            <TouchableOpacity
              style={[styles.modalPrimaryBtn, paying && { opacity: 0.5 }]}
              onPress={handlePay}
              disabled={paying}
            >
              {paying ? <ActivityIndicator color={t.bg} /> : <Text style={styles.modalPrimaryText}>Record Payment</Text>}
            </TouchableOpacity>
            <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setPayRider(null)}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={showInvite} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            {generatedCode ? (
              <>
                <Text style={styles.modalTitle}>Invite Created</Text>
                <Text style={styles.modalBody}>Share this code with your rider to join the fleet.</Text>
                <View style={styles.codeBox}>
                  <Text style={styles.codeText}>{generatedCode}</Text>
                  <Text style={styles.codeHint}>Enter during sign-up as Rider</Text>
                </View>
                <View style={styles.modalActionsRow}>
                  <TouchableOpacity style={styles.modalSecondaryBtn} onPress={() => handleCopyCode(generatedCode)}>
                    <Text style={styles.modalSecondaryText}>Copy</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.modalSecondaryBtn} onPress={() => handleShareCode(generatedCode)}>
                    <Text style={styles.modalSecondaryText}>Share</Text>
                  </TouchableOpacity>
                </View>
                <TouchableOpacity style={styles.modalPrimaryBtn} onPress={closeInviteModal}>
                  <Text style={styles.modalPrimaryText}>Done</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <Text style={styles.modalTitle}>Invite a Rider</Text>
                <Text style={styles.modalBody}>Optionally add their details. We'll generate a unique invite code.</Text>
                <TextInput
                  style={styles.modalInput}
                  placeholder="Rider name (optional)"
                  value={inviteeName}
                  onChangeText={setInviteeName}
                  placeholderTextColor={t.placeholder}
                />
                <TextInput
                  style={styles.modalInput}
                  placeholder="Phone (optional)"
                  value={inviteePhone}
                  onChangeText={setInviteePhone}
                  keyboardType="phone-pad"
                  placeholderTextColor={t.placeholder}
                />
                <TouchableOpacity
                  style={[styles.modalPrimaryBtn, creating && { opacity: 0.5 }]}
                  onPress={handleCreateInvite}
                  disabled={creating}
                >
                  <Text style={styles.modalPrimaryText}>{creating ? "Generating..." : "Generate Code"}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.modalCancelBtn} onPress={closeInviteModal}>
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );

  if (isMobile) return content;
  return (
    <View style={styles.wrapper}>
      <OwnerSidebar active="riders" />
      {content}
    </View>
  );
}
