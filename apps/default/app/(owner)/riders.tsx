import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  useWindowDimensions,
  Modal,
  TextInput,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import OwnerSidebar from "../../components/OwnerSidebar";
import { useTheme, type Theme } from "../../lib/theme";
import { useToast } from "../../lib/toast";
import { useConfirm } from "../../lib/confirm";
import { usePaywall } from "../../lib/plan";
import ModalOverlay from "../../components/ModalOverlay";

const PAY_CURRENCIES = ["NGN", "USD", "GBP", "EUR", "GHS", "KES", "ZAR"];

function formatExpiry(expiresAt: number | undefined): string | null {
  if (!expiresAt) return null;
  const minsLeft = Math.round((expiresAt - Date.now()) / 60000);
  if (minsLeft <= 0) return "Expired";
  if (minsLeft < 60) return `${minsLeft}m left`;
  const h = Math.floor(minsLeft / 60);
  const m = minsLeft % 60;
  return m > 0 ? `${h}h ${m}m left` : `${h}h left`;
}
const CARD_BG_LIGHT = "#F2EDE4";

// Deterministic avatar background colour from rider name
const AVATAR_COLORS = ["#2D2D2D", "#1A3A2A", "#1A2A3A", "#2A1A3A", "#3A1A1A", "#1A3A3A"];
function avatarColor(name: string) {
  const idx = name.charCodeAt(0) % AVATAR_COLORS.length;
  return AVATAR_COLORS[idx];
}

function statusConfig(status: string) {
  if (status === "available") return { label: "ACTIVE NOW", bg: "#EAFAF1", text: "#196F3D", dot: "#22C55E" };
  if (status === "busy")      return { label: "ON BREAK",   bg: "#FEF9E7", text: "#9A7D0A", dot: "#F59E0B" };
  return                             { label: "OFFLINE",    bg: "#F4F4F4", text: "#6B7280", dot: "#D1D5DB" };
}

function createStyles(t: Theme) {
  const isLight = t.bg === "#FFFFFF";
  const cardBg = isLight ? CARD_BG_LIGHT : "#1A1A1A";

  return StyleSheet.create({
    root: { flex: 1, backgroundColor: t.bgSecondary },
    wrapper: { flex: 1, flexDirection: "row" },
    main: { flex: 1, backgroundColor: t.bgSecondary },

    // Top bar
    topBar: {
      backgroundColor: "#000000",
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 20,
      paddingTop: 52,
      paddingBottom: 16,
    },
    topBarLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
    topBarBrand: { color: "#FFFFFF", fontSize: 16, fontWeight: "900", letterSpacing: 1 },
    topBarRight: { flexDirection: "row", alignItems: "center", gap: 12 },
    topBarAvatar: {
      width: 34, height: 34, borderRadius: 17,
      backgroundColor: "rgba(255,255,255,0.2)",
      alignItems: "center", justifyContent: "center",
    },

    // Header
    pageHeader: { paddingHorizontal: 20, paddingTop: 22, paddingBottom: 16, backgroundColor: t.bg },
    pageTitle: { fontSize: 28, fontWeight: "800", color: t.text, letterSpacing: -0.5 },

    // Search bar
    searchBar: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginHorizontal: 16,
      marginBottom: 16,
      backgroundColor: t.surface,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 13,
      borderWidth: 1,
      borderColor: t.border,
    },
    searchInput: { flex: 1, fontSize: 14, color: t.text },

    // Rider card
    card: {
      backgroundColor: cardBg,
      marginHorizontal: 16,
      marginBottom: 12,
      borderRadius: 16,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: isLight ? "#E4DDD3" : "#2D2D2D",
    },
    cardTop: {
      flexDirection: "row",
      alignItems: "center",
      padding: 16,
      gap: 14,
    },
    avatarWrap: { position: "relative" },
    avatar: {
      width: 76, height: 76, borderRadius: 12,
      alignItems: "center", justifyContent: "center",
    },
    avatarInitials: { fontSize: 26, fontWeight: "800", color: "#FFFFFF" },
    statusDot: {
      position: "absolute", bottom: 4, left: 4,
      width: 12, height: 12, borderRadius: 6,
      borderWidth: 2, borderColor: cardBg,
    },
    riderInfo: { flex: 1 },
    riderName: { fontSize: 18, fontWeight: "800", color: t.text, marginBottom: 3 },
    riderVehicle: { fontSize: 13, color: t.textSecondary },
    cardActions: { flexDirection: "row", gap: 10 },
    actionIcon: {
      width: 34, height: 34, borderRadius: 8,
      backgroundColor: isLight ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.08)",
      alignItems: "center", justifyContent: "center",
    },
    cardDivider: {
      height: 1,
      backgroundColor: isLight ? "#DDD6CC" : "#2D2D2D",
      marginHorizontal: 16,
    },
    cardBottom: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    ratingRow: { flexDirection: "row", alignItems: "center", gap: 5 },
    ratingValue: { fontSize: 16, fontWeight: "800", color: t.text },
    ratingCount: { fontSize: 14, color: t.textSecondary },
    statusBadge: {
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    statusBadgeText: { fontSize: 11, fontWeight: "800", letterSpacing: 0.3 },

    // Inactive overlay
    cardInactive: { opacity: 0.45 },

    // Empty state
    emptyState: { alignItems: "center", paddingVertical: 60 },
    emptyText: { color: t.textSecondary, fontSize: 14, marginTop: 12, textAlign: "center" },

    // FAB
    fab: {
      position: "absolute", bottom: 28, right: 20,
      width: 52, height: 52, borderRadius: 14,
      backgroundColor: "#000000",
      alignItems: "center", justifyContent: "center",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.25,
      shadowRadius: 8,
      elevation: 8,
    },

    // Pending invites section
    inviteSection: { marginHorizontal: 16, marginBottom: 16 },
    inviteSectionLabel: {
      fontSize: 11, fontWeight: "800", color: t.textSecondary,
      letterSpacing: 0.7, marginBottom: 8,
    },
    inviteRow: {
      flexDirection: "row", alignItems: "center",
      backgroundColor: t.surface,
      borderRadius: 12, padding: 14,
      marginBottom: 8, gap: 8,
      borderWidth: 1, borderColor: t.border,
    },
    inviteCode: { fontSize: 18, fontWeight: "900", letterSpacing: 3, color: t.text },
    inviteMeta: { fontSize: 12, color: t.textSecondary, marginTop: 1 },
    inviteActionBtn: {
      paddingHorizontal: 10, paddingVertical: 6,
      borderRadius: 8, backgroundColor: t.bgTertiary,
    },
    inviteActionText: { fontSize: 12, fontWeight: "600", color: t.text },
    inviteRevokeBtn: {
      paddingHorizontal: 10, paddingVertical: 6,
      borderRadius: 8, backgroundColor: t.dangerLight,
    },
    inviteRevokeText: { fontSize: 12, fontWeight: "600", color: t.danger },

    // Invite modal
    modalOverlay: {
      flex: 1, backgroundColor: "rgba(0,0,0,0.6)",
      justifyContent: "flex-end",
    },
    modalCard: {
      backgroundColor: t.surface,
      borderTopLeftRadius: 24, borderTopRightRadius: 24,
      padding: 24, maxHeight: "85%",
      borderTopWidth: 1, borderLeftWidth: 1, borderRightWidth: 1,
      borderColor: t.border,
    },
    modalHandle: {
      width: 40, height: 4, backgroundColor: t.border,
      borderRadius: 2, alignSelf: "center", marginBottom: 20,
    },
    modalTitle: { fontSize: 20, fontWeight: "800", color: t.text, marginBottom: 4 },
    modalSubtitle: { fontSize: 14, color: t.textSecondary, marginBottom: 20 },
    modalInput: {
      borderWidth: 1, borderColor: t.border, borderRadius: 12,
      paddingHorizontal: 14, paddingVertical: 13,
      fontSize: 14, color: t.text, marginBottom: 12,
      backgroundColor: t.bgSecondary,
    },
    codeBox: {
      backgroundColor: t.bgTertiary, borderRadius: 14,
      paddingVertical: 24, alignItems: "center", marginBottom: 16,
      borderWidth: 1, borderColor: t.border,
    },
    codeText: { fontSize: 36, fontWeight: "900", letterSpacing: 10, color: t.text },
    codeHint: { fontSize: 12, color: t.textSecondary, marginTop: 6 },
    modalActionsRow: { flexDirection: "row", gap: 10, marginBottom: 12 },
    modalSecondaryBtn: {
      flex: 1, borderWidth: 1, borderColor: t.border,
      borderRadius: 12, paddingVertical: 12, alignItems: "center",
      backgroundColor: t.bgSecondary,
    },
    modalSecondaryText: { color: t.text, fontWeight: "600", fontSize: 14 },
    modalPrimaryBtn: {
      backgroundColor: t.text, borderRadius: 12,
      paddingVertical: 15, alignItems: "center",
    },
    modalPrimaryText: { color: t.bg, fontWeight: "700", fontSize: 15 },
    modalCancelBtn: { alignItems: "center", paddingVertical: 12 },
    modalCancelText: { color: t.textSecondary, fontWeight: "500", fontSize: 14 },

    // Pay modal
    payModalTitle: { fontSize: 20, fontWeight: "800", color: t.text, marginBottom: 4 },
    payRiderName: { fontSize: 15, fontWeight: "600", color: t.accent, marginBottom: 20 },
    payCurrencyRow: { flexDirection: "row" as const, gap: 8, marginBottom: 16 },
    payCurrencyBtn: {
      borderRadius: 100, paddingHorizontal: 12, paddingVertical: 7,
      borderWidth: 1, borderColor: t.border, backgroundColor: t.bgSecondary,
    },
    payCurrencyBtnActive: { backgroundColor: t.text, borderColor: t.text },
    payCurrencyText: { fontSize: 12, color: t.textSecondary, fontWeight: "600" },
    payCurrencyTextActive: { color: t.bg },
    payAmountInput: {
      borderWidth: 1, borderColor: t.border, borderRadius: 12,
      paddingHorizontal: 14, paddingVertical: 14,
      fontSize: 28, fontWeight: "800", color: t.text,
      backgroundColor: t.bgSecondary, marginBottom: 16, textAlign: "center" as const,
    },
    payNoteInput: {
      borderWidth: 1, borderColor: t.border, borderRadius: 12,
      paddingHorizontal: 14, paddingVertical: 12,
      fontSize: 14, color: t.text, backgroundColor: t.bgSecondary, marginBottom: 16,
    },
    fieldLabel: {
      fontSize: 11, fontWeight: "700", color: t.textSecondary,
      letterSpacing: 0.5, marginBottom: 8,
    },
  });
}

export default function RidersScreen() {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);

  const router = useRouter();
  const riders     = useQuery(api.riders.listAll) ?? [];
  const invites    = useQuery(api.fleet.listMyInvites) ?? [];
  const toggleActive  = useMutation(api.riders.toggleActive);
  const deleteRider   = useMutation(api.riders.deleteRider);
  const createInvite  = useMutation(api.fleet.createInvite);
  const revokeInvite  = useMutation(api.fleet.revokeInvite);
  const createPayment = useMutation(api.payments.create);

  const [search, setSearch] = useState("");
  const toast = useToast();
  const confirm = useConfirm();
  const handlePaywall = usePaywall();
  const [showInvite, setShowInvite] = useState(false);
  const [inviteeName, setInviteeName] = useState("");
  const [inviteePhone, setInviteePhone] = useState("");
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [payRider, setPayRider] = useState<{ id: Id<"riders">; name: string } | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payCurrency, setPayCurrency] = useState("NGN");
  const [payNote, setPayNote] = useState("");
  const [paying, setPaying] = useState(false);

  const pendingInvites = invites.filter((i) => i.status === "pending");

  const filteredRiders = search
    ? riders.filter((r) =>
        r.name.toLowerCase().includes(search.toLowerCase()) ||
        r.vehicleType.toLowerCase().includes(search.toLowerCase()) ||
        r.licensePlate.toLowerCase().includes(search.toLowerCase())
      )
    : riders;

  async function handleCopyCode(code: string) {
    await Clipboard.setStringAsync(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode((c) => (c === code ? null : c)), 2000);
  }


  function closeInviteModal() {
    setShowInvite(false);
    setGeneratedCode(null);
    setInviteeName("");
    setInviteePhone("");
  }

  async function handleCreateInvite() {
    if (!inviteeName.trim()) {
      toast.error("Rider name is required to create an invite.");
      return;
    }
    setCreating(true);
    try {
      const code = await createInvite({
        inviteeName: inviteeName.trim(),
        inviteePhone: inviteePhone.trim() || undefined,
      });
      setGeneratedCode(code);
      setInviteeName("");
      setInviteePhone("");
    } catch (e: unknown) {
      if (await handlePaywall(e)) return;
      toast.error(e instanceof Error ? e.message : "Failed to create invite");
    } finally {
      setCreating(false);
    }
  }

  async function handlePay() {
    if (!payRider) return;
    const amt = parseFloat(payAmount);
    if (!payAmount || isNaN(amt) || amt <= 0) { toast.error("Enter a valid amount"); return; }
    setPaying(true);
    try {
      await createPayment({ riderId: payRider.id, amount: amt, currency: payCurrency, note: payNote.trim() || undefined });
      toast.success(`${payCurrency} ${amt.toFixed(2)} paid to ${payRider.name}`);
      setPayRider(null); setPayAmount(""); setPayNote("");
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to record payment");
    } finally { setPaying(false); }
  }

  const content = (
    <View style={styles.root}>
      {/* Top bar */}
      <View style={styles.topBar}>
        <View style={styles.topBarLeft}>
          <Ionicons name="bus-outline" size={20} color="#FFFFFF" />
          <Text style={styles.topBarBrand}>VELO</Text>
        </View>
        <View style={styles.topBarRight}>
          <TouchableOpacity onPress={() => router.push("/(owner)/notifications")}>
            <Ionicons name="notifications-outline" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.topBarAvatar} onPress={() => router.push("/(owner)/profile")}>
            <Ionicons name="person-outline" size={16} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Title */}
      <View style={styles.pageHeader}>
        <Text style={styles.pageTitle}>Owner Riders</Text>
      </View>

      <FlatList
        data={filteredRiders}
        keyExtractor={(r) => r._id}
        contentContainerStyle={{ paddingBottom: 100 }}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <>
            {/* Search */}
            <View style={styles.searchBar}>
              <Ionicons name="search-outline" size={18} color={t.textSecondary} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search riders by name or vehicle..."
                placeholderTextColor={t.placeholder}
                value={search}
                onChangeText={setSearch}
              />
              {search.length > 0 && (
                <TouchableOpacity onPress={() => setSearch("")}>
                  <Ionicons name="close-circle" size={16} color={t.textSecondary} />
                </TouchableOpacity>
              )}
            </View>

            {/* Pending invites */}
            {pendingInvites.length > 0 && (
              <View style={styles.inviteSection}>
                <Text style={styles.inviteSectionLabel}>PENDING INVITES</Text>
                {pendingInvites.map((inv) => {
                  const expiry = formatExpiry((inv as any).expiresAt);
                  const isCopied = copiedCode === inv.code;
                  return (
                    <View key={inv._id} style={styles.inviteRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.inviteCode}>{inv.code}</Text>
                        <Text style={styles.inviteMeta}>
                          {inv.inviteeName ?? "Unnamed"}
                          {inv.inviteePhone ? ` · ${inv.inviteePhone}` : ""}
                        </Text>
                        {expiry && (
                          <Text style={[styles.inviteMeta, {
                            color: expiry === "Expired" ? t.danger : t.textTertiary,
                            marginTop: 2,
                          }]}>
                            ⏰ {expiry}
                          </Text>
                        )}
                      </View>
                      <TouchableOpacity
                        style={[styles.inviteActionBtn, isCopied && { backgroundColor: t.successLight }]}
                        onPress={() => handleCopyCode(inv.code)}
                      >
                        <Text style={[styles.inviteActionText, isCopied && { color: t.success }]}>
                          {isCopied ? "Copied!" : "Copy"}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.inviteRevokeBtn}
                        onPress={async () => {
                          const ok = await confirm({
                            title: "Revoke Invite?",
                            message: `The code ${inv.code} for ${inv.inviteeName ?? "this rider"} will stop working immediately.`,
                            confirmText: "Revoke",
                            destructive: true,
                            icon: "close-circle-outline",
                          });
                          if (!ok) return;
                          try {
                            await revokeInvite({ inviteId: inv._id });
                            toast.success("Invite revoked successfully.");
                          } catch (e: unknown) {
                            toast.error(e instanceof Error ? e.message : "Failed to revoke invite.");
                          }
                        }}
                      >
                        <Text style={styles.inviteRevokeText}>Revoke</Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>
            )}
          </>
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="bicycle-outline" size={44} color={t.textTertiary} />
            <Text style={styles.emptyText}>No riders yet.{"\n"}Tap + to invite your first rider.</Text>
          </View>
        }
        renderItem={({ item: rider }) => {
          const sc = statusConfig(rider.status);
          const initials = rider.name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);
          return (
            <View style={[styles.card, !rider.isActive && styles.cardInactive]}>
              <View style={styles.cardTop}>
                {/* Avatar */}
                <View style={styles.avatarWrap}>
                  <View style={[styles.avatar, { backgroundColor: avatarColor(rider.name) }]}>
                    <Text style={styles.avatarInitials}>{initials}</Text>
                  </View>
                  <View style={[styles.statusDot, { backgroundColor: sc.dot }]} />
                </View>

                {/* Info */}
                <View style={styles.riderInfo}>
                  <Text style={styles.riderName}>{rider.name}</Text>
                  <Text style={styles.riderVehicle}>
                    {rider.vehicleType.charAt(0).toUpperCase() + rider.vehicleType.slice(1)} · {rider.licensePlate}
                  </Text>
                </View>

                {/* Actions */}
                <View style={styles.cardActions}>
                  <TouchableOpacity
                    style={styles.actionIcon}
                    onPress={() => { setPayRider({ id: rider._id, name: rider.name }); setPayAmount(""); setPayNote(""); }}
                  >
                    <Ionicons name="pencil-outline" size={16} color={t.text} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.actionIcon}
                    onPress={async () => {
                      const ok = await confirm({
                        title: rider.isActive ? "Deactivate Rider?" : "Activate Rider?",
                        message: rider.isActive
                          ? `${rider.name} will stop receiving new trips.`
                          : `${rider.name} will be able to receive trips again.`,
                        confirmText: rider.isActive ? "Deactivate" : "Activate",
                        destructive: rider.isActive,
                        icon: rider.isActive ? "pause-circle-outline" : "play-circle-outline",
                      });
                      if (!ok) return;
                      try {
                        await toggleActive({ riderId: rider._id, isActive: !rider.isActive });
                        toast.success(rider.isActive ? `${rider.name} deactivated.` : `${rider.name} activated.`);
                      } catch (e: unknown) {
                        toast.error(e instanceof Error ? e.message : "Failed to update rider.");
                      }
                    }}
                  >
                    <Ionicons name="trash-outline" size={16} color={t.danger} />
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.cardDivider} />

              <View style={styles.cardBottom}>
                <View style={styles.ratingRow}>
                  <Ionicons name="star-outline" size={16} color="#D97706" />
                  <Text style={styles.ratingValue}>{rider.rating.toFixed(1)}</Text>
                  <Text style={styles.ratingCount}>({rider.totalDeliveries})</Text>
                </View>
                <View style={[styles.statusBadge, { backgroundColor: sc.bg }]}>
                  <Text style={[styles.statusBadgeText, { color: sc.text }]}>{sc.label}</Text>
                </View>
              </View>
            </View>
          );
        }}
      />

      {/* FAB */}
      <TouchableOpacity style={styles.fab} onPress={() => setShowInvite(true)}>
        <Ionicons name="add" size={26} color="#FFFFFF" />
      </TouchableOpacity>

      {/* Invite modal */}
      <Modal visible={showInvite} transparent animationType="slide">
        <ModalOverlay style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHandle} />
            {generatedCode ? (
              <>
                <Text style={styles.modalTitle}>Invite Created</Text>
                <Text style={styles.modalSubtitle}>Share this code — riders enter it during sign-up.</Text>
                <View style={styles.codeBox}>
                  <Text style={styles.codeText}>{generatedCode}</Text>
                  <Text style={styles.codeHint}>Valid for one rider only</Text>
                </View>
                <View style={styles.modalActionsRow}>
                  <TouchableOpacity
                    style={[styles.modalSecondaryBtn, copiedCode === generatedCode && { backgroundColor: t.successLight, borderColor: t.success }]}
                    onPress={() => handleCopyCode(generatedCode!)}
                  >
                    <Text style={[styles.modalSecondaryText, copiedCode === generatedCode && { color: t.success }]}>
                      {copiedCode === generatedCode ? "Copied!" : "Copy"}
                    </Text>
                  </TouchableOpacity>
                </View>
                <TouchableOpacity style={styles.modalPrimaryBtn} onPress={closeInviteModal}>
                  <Text style={styles.modalPrimaryText}>Done</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <Text style={styles.modalTitle}>Invite a Rider</Text>
                <Text style={styles.modalSubtitle}>Generate a unique code for a new rider to join your fleet.</Text>
                <TextInput
                  style={[styles.modalInput, !inviteeName.trim() && { borderColor: t.border }]}
                  placeholder="Rider full name *"
                  value={inviteeName}
                  onChangeText={setInviteeName}
                  autoFocus
                  placeholderTextColor={t.placeholder}
                />
                <TextInput
                  style={styles.modalInput}
                  placeholder="Phone number (optional)"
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
                  {creating ? <ActivityIndicator color={t.bg} /> : <Text style={styles.modalPrimaryText}>Generate Invite Code</Text>}
                </TouchableOpacity>
                <TouchableOpacity style={styles.modalCancelBtn} onPress={closeInviteModal}>
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </ModalOverlay>
      </Modal>

      {/* Pay modal (pencil icon) */}
      <Modal visible={!!payRider} transparent animationType="slide">
        <ModalOverlay style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHandle} />
            <Text style={styles.payModalTitle}>Pay Rider</Text>
            <Text style={styles.payRiderName}>{payRider?.name}</Text>

            <Text style={styles.fieldLabel}>CURRENCY</Text>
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

            <Text style={styles.fieldLabel}>AMOUNT</Text>
            <TextInput
              style={styles.payAmountInput}
              placeholder="0.00"
              value={payAmount}
              onChangeText={setPayAmount}
              keyboardType="decimal-pad"
              placeholderTextColor={t.placeholder}
              autoFocus
            />

            <Text style={styles.fieldLabel}>NOTE (OPTIONAL)</Text>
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
        </ModalOverlay>
      </Modal>
    </View>
  );

  if (!isMobile) {
    return (
      <View style={styles.wrapper}>
        <OwnerSidebar active="riders" />
        {content}
      </View>
    );
  }

  return content;
}
