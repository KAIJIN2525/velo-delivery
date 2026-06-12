import React, { useMemo, useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  useWindowDimensions,
  ActivityIndicator,
} from "react-native";
import { useQuery, useMutation, useAction } from "convex/react";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { api } from "@/convex/_generated/api";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import OwnerSidebar from "../../components/OwnerSidebar";
import { useTheme, type Theme } from "../../lib/theme";
import { useToast } from "../../lib/toast";
import { useConfirm } from "../../lib/confirm";
import ModalOverlay from "../../components/ModalOverlay";

const NAIRA = "₦";

// ─── Helpers ─────────────────────────────────────────────────────────────────
const AVATAR_COLORS = [
  "#1A2A3A",
  "#2A1A3A",
  "#1A3A2A",
  "#3A2A1A",
  "#1A1A3A",
  "#2A2A1A",
];
function avatarColor(name: string) {
  return AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length];
}
function initials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}
function riderShortId(id: string) {
  return `#RID-${id.slice(-4).toUpperCase()}`;
}
function batchId(id: string) {
  return `#SET-${id.slice(-6).toUpperCase()}`;
}
function naira(n: number) {
  return `${NAIRA}${n.toLocaleString("en")}`;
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
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 20,
      paddingTop: 52,
      paddingBottom: 16,
    },
    topBarLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
    topBarTitle: { color: "#FFFFFF", fontSize: 18, fontWeight: "700" },
    topBarAvatar: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: "rgba(255,255,255,0.15)",
      alignItems: "center",
      justifyContent: "center",
    },

    // Wallet card
    walletCard: {
      flexDirection: "row",
      alignItems: "center",
      marginHorizontal: 16,
      marginTop: 16,
      backgroundColor: "#111111",
      borderRadius: 16,
      padding: 18,
    },
    walletLabel: {
      fontSize: 11,
      fontWeight: "700",
      color: "rgba(255,255,255,0.5)",
      letterSpacing: 0.8,
      marginBottom: 6,
    },
    walletBalance: {
      fontSize: 26,
      fontWeight: "900",
      color: "#FFFFFF",
      letterSpacing: -0.5,
    },
    fundBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: "rgba(255,255,255,0.15)",
      borderRadius: 12,
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    fundBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },

    // Upgrade banner (Free tier — wallet/auto-payouts locked)
    upgradeBanner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginHorizontal: 16,
      marginTop: 16,
      backgroundColor: "#111111",
      borderRadius: 16,
      padding: 16,
    },
    upgradeBannerText: { flex: 1 },
    upgradeBannerTitle: { color: "#FFFFFF", fontSize: 14, fontWeight: "800", marginBottom: 3 },
    upgradeBannerSub: { color: "rgba(255,255,255,0.6)", fontSize: 12, lineHeight: 16 },
    upgradeBannerBtn: {
      backgroundColor: "rgba(255,255,255,0.15)",
      borderRadius: 10,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    upgradeBannerBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },
    modalSub: {
      fontSize: 14,
      color: t.textSecondary,
      lineHeight: 20,
      marginBottom: 20,
    },
    quickRow: {
      flexDirection: "row",
      gap: 8,
      marginBottom: 20,
      flexWrap: "wrap",
    },
    quickBtn: {
      borderRadius: 100,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.bgSecondary,
    },
    quickBtnText: { fontSize: 13, fontWeight: "600", color: t.text },

    // Hero card
    heroCard: {
      margin: 16,
      borderRadius: 18,
      backgroundColor: isLight ? "#EDE8DF" : "#1A1A1A",
      padding: 22,
      borderWidth: 1,
      borderColor: isLight ? "#DDD6CC" : "#2D2D2D",
      overflow: "hidden",
    },
    heroLabel: {
      fontSize: 11,
      fontWeight: "700",
      color: isLight ? "#8B7355" : "#9CA3AF",
      letterSpacing: 0.8,
      marginBottom: 10,
    },
    heroAmountRow: {
      flexDirection: "row",
      alignItems: "flex-end",
      gap: 6,
      marginBottom: 20,
    },
    heroAmount: {
      fontSize: 36,
      fontWeight: "900",
      color: t.text,
      letterSpacing: -1,
    },
    heroCurrency: {
      fontSize: 13,
      fontWeight: "600",
      color: t.textSecondary,
      marginBottom: 5,
    },
    heroPayBtn: {
      backgroundColor: "#000000",
      borderRadius: 12,
      paddingVertical: 14,
      alignItems: "center",
      flexDirection: "row",
      justifyContent: "center",
      gap: 8,
      marginBottom: 10,
    },
    heroPayBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },
    heroExportBtn: {
      backgroundColor: "transparent",
      borderRadius: 12,
      borderWidth: 1,
      borderColor: isLight ? "#C8BEB0" : "#3D3D3D",
      paddingVertical: 13,
      alignItems: "center",
      flexDirection: "row",
      justifyContent: "center",
      gap: 8,
    },
    heroExportBtnText: { color: t.text, fontWeight: "600", fontSize: 14 },

    // Info cards row
    infoRow: {
      flexDirection: "row",
      marginHorizontal: 16,
      gap: 12,
      marginBottom: 12,
    },
    infoCard: {
      flex: 1,
      backgroundColor: t.surface,
      borderRadius: 14,
      padding: 16,
      borderWidth: 1,
      borderColor: t.border,
    },
    infoCardLabel: { fontSize: 12, color: t.textSecondary, marginBottom: 6 },
    infoCardValue: {
      fontSize: 26,
      fontWeight: "800",
      color: t.text,
      marginBottom: 10,
    },
    progressBg: {
      height: 4,
      backgroundColor: t.bgTertiary,
      borderRadius: 2,
      overflow: "hidden",
    },
    progressFill: { height: 4, backgroundColor: t.text, borderRadius: 2 },
    infoCardSub: { fontSize: 12, color: t.textSecondary, marginTop: 4 },

    // Section header
    sectionRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 16,
      marginTop: 20,
      marginBottom: 12,
    },
    sectionTitle: { fontSize: 18, fontWeight: "800", color: t.text },
    sectionAction: { flexDirection: "row", alignItems: "center", gap: 4 },
    sectionActionText: {
      fontSize: 13,
      color: t.textSecondary,
      fontWeight: "500",
    },

    // Pending settlement cards
    settlementCard: {
      backgroundColor: t.surface,
      marginHorizontal: 16,
      marginBottom: 10,
      borderRadius: 14,
      padding: 16,
      borderWidth: 1,
      borderColor: t.border,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    settleAvatar: {
      width: 46,
      height: 46,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
    },
    settleAvatarText: { fontSize: 15, fontWeight: "800", color: "#FFFFFF" },
    settleInfo: { flex: 1 },
    settleName: { fontSize: 14, fontWeight: "700", color: t.text },
    settleId: { fontSize: 12, color: t.textSecondary, marginTop: 1 },
    settleDeliveries: { fontSize: 12, color: t.textSecondary },
    settleRight: { alignItems: "flex-end", gap: 8 },
    settleAmount: { fontSize: 15, fontWeight: "800", color: t.text },
    settleAmountLabel: {
      fontSize: 9,
      fontWeight: "700",
      color: t.textTertiary,
      letterSpacing: 0.5,
    },
    settlePayBtn: {
      backgroundColor: "#000000",
      borderRadius: 8,
      paddingHorizontal: 16,
      paddingVertical: 8,
    },
    settlePayBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },

    // History table
    historyTable: {
      backgroundColor: t.surface,
      marginHorizontal: 16,
      borderRadius: 14,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: t.border,
    },
    historyHeader: {
      flexDirection: "row",
      backgroundColor: t.bgTertiary,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
    },
    historyHeaderText: {
      fontSize: 10,
      fontWeight: "800",
      color: t.textSecondary,
      letterSpacing: 0.5,
    },
    historyRow: {
      flexDirection: "row",
      paddingHorizontal: 14,
      paddingVertical: 13,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
    },
    historyRowLast: { borderBottomWidth: 0 },
    historyCell: { fontSize: 13, color: t.text, fontWeight: "500" },
    historyCellSub: { fontSize: 11, color: t.textSecondary, marginTop: 1 },
    colBatch: { flex: 1.2 },
    colDate: { flex: 1 },
    colCount: { flex: 0.9 },
    colAmount: { flex: 0.9, alignItems: "flex-end" },

    // Empty
    emptyText: {
      color: t.textSecondary,
      fontSize: 13,
      textAlign: "center",
      paddingVertical: 20,
    },

    // Pay modal
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.6)",
      justifyContent: "flex-end",
    },
    modalCard: {
      backgroundColor: t.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      padding: 24,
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
    modalTitle: {
      fontSize: 20,
      fontWeight: "800",
      color: t.text,
      marginBottom: 4,
    },
    modalRiderName: {
      fontSize: 15,
      fontWeight: "600",
      color: t.accent,
      marginBottom: 20,
    },
    fieldLabel: {
      fontSize: 11,
      fontWeight: "700",
      color: t.textSecondary,
      letterSpacing: 0.4,
      marginBottom: 8,
    },
    currencyRow: { flexDirection: "row" as const, gap: 8, marginBottom: 16 },
    currencyBtn: {
      borderRadius: 100,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.bgSecondary,
    },
    currencyBtnActive: { backgroundColor: t.text, borderColor: t.text },
    currencyText: { fontSize: 12, color: t.textSecondary, fontWeight: "600" },
    currencyTextActive: { color: t.bg },
    amountInput: {
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 14,
      fontSize: 28,
      fontWeight: "800",
      color: t.text,
      backgroundColor: t.bgSecondary,
      marginBottom: 16,
      textAlign: "center" as const,
    },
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
    },
    primaryBtn: {
      backgroundColor: t.text,
      borderRadius: 12,
      paddingVertical: 15,
      alignItems: "center",
    },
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
  const toast = useToast();
  const confirm = useConfirm();

  const plan = useQuery(api.subscriptions.getMyPlan);
  const isBusiness = plan?.plan === "business";
  const riders = useQuery(api.riders.listAll) ?? [];
  const paySummary = useQuery(api.payments.getSummaryByOwner);
  const paymentList = useQuery(api.payments.listByOwner) ?? [];
  const settlements = useQuery(api.payments.getPendingSettlements) ?? [];
  const wallet = useQuery(api.wallet.getMyWallet);
  const payRiderTransfer = useAction(api.paystack.payRiderTransfer);
  const payRider = useMutation(api.payments.payRider);
  const initializeFunding = useAction(api.paystack.initializeFunding);
  const verifyFunding = useAction(api.paystack.verifyFunding);
  const reconcileFundings = useAction(api.paystack.reconcileFundings);

  // Recover any payments that completed but weren't credited (e.g. tab closed early)
  useEffect(() => {
    reconcileFundings({})
      .then((r) => {
        if (r.credited > 0)
          toast.success(
            `Wallet credited ${naira(r.amount)} from a previous payment.`,
          );
      })
      .catch(() => {});
  }, []);

  const [payingId, setPayingId] = useState<string | null>(null);
  const [showFund, setShowFund] = useState(false);
  const [fundAmount, setFundAmount] = useState("");
  const [funding, setFunding] = useState(false);

  const balance = wallet?.balance ?? 0;

  async function handleFundWallet() {
    const amt = parseFloat(fundAmount);
    if (!fundAmount || isNaN(amt) || amt < 100) {
      toast.error("Enter at least ₦100.");
      return;
    }
    setFunding(true);
    try {
      const returnUrl = Linking.createURL("(owner)/payments");
      const { authorizationUrl, reference } = await initializeFunding({
        amount: amt,
        callbackUrl: returnUrl,
      });
      // Open Paystack checkout. openAuthSessionAsync auto-closes the in-app browser
      // when Paystack redirects back; we still poll verify to confirm the payment.
      WebBrowser.openAuthSessionAsync(authorizationUrl, returnUrl).catch(() => {});
      toast.info("Complete payment in the Paystack window…");

      let credited = false;
      for (let i = 0; i < 24; i++) {
        await new Promise((r) => setTimeout(r, 2500)); // ~60s total
        try {
          const result = await verifyFunding({ reference });
          if (result.success) {
            toast.success(`Wallet funded with ${naira(result.amount)}.`);
            credited = true;
            break;
          }
        } catch {
          // keep polling
        }
      }
      if (credited) {
        setShowFund(false);
        setFundAmount("");
      } else {
        toast.info(
          "Payment not confirmed yet. It'll reflect once Paystack settles it.",
        );
      }
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Could not start payment.");
    } finally {
      setFunding(false);
    }
  }

  const displayTotal = settlements.reduce((s, x) => s + x.totalFee, 0);
  const activeRiders = riders.filter(
    (r) => r.isActive && r.status !== "offline",
  );
  const activeRatio =
    riders.length > 0 ? activeRiders.length / riders.length : 0;

  type Settlement = (typeof settlements)[number];

  async function settleRider(s: Settlement) {
    // Free plan: automatic bank transfers are locked — record a manual settlement instead.
    if (!isBusiness) {
      const ok = await confirm({
        title: `Mark ${s.riderName} as paid?`,
        message: `Record ${naira(s.totalFee)} as paid for ${s.deliveryCount} delivery${s.deliveryCount > 1 ? "ies" : "y"} (e.g. you paid cash or via your bank app). Automatic transfers from a wallet are a Business feature.`,
        confirmText: `Mark ${naira(s.totalFee)} paid`,
        icon: "cash-outline",
      });
      if (!ok) return;
      setPayingId(s.riderId);
      try {
        await payRider({ riderId: s.riderId, tripIds: s.tripIds, note: "Manual settlement" });
        toast.success(`Marked ${naira(s.totalFee)} as paid to ${s.riderName}.`);
      } catch (e: unknown) {
        toast.error(e instanceof Error ? e.message : "Failed to record payment.");
      } finally {
        setPayingId(null);
      }
      return;
    }

    const ok = await confirm({
      title: `Pay ${s.riderName}?`,
      message: `Transfer ${naira(s.totalFee)} to their bank for ${s.deliveryCount} delivery${s.deliveryCount > 1 ? "ies" : "y"}. Funds come from your wallet.`,
      confirmText: `Pay ${naira(s.totalFee)}`,
      icon: "cash-outline",
    });
    if (!ok) return;
    setPayingId(s.riderId);
    try {
      await payRiderTransfer({ riderId: s.riderId, tripIds: s.tripIds });
      toast.success(`${naira(s.totalFee)} transferred to ${s.riderName}.`);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Payment failed.";
      // Paystack starter accounts can't send transfers — offer manual settlement
      if (/third party|starter|transfer|not allowed/i.test(msg)) {
        const manual = await confirm({
          title: "Record as manual payment?",
          message:
            "Automatic transfers aren't enabled on your Paystack tier yet. Mark this as paid (e.g. you paid cash or via your bank app) to keep your records accurate?",
          confirmText: "Mark as paid",
          icon: "cash-outline",
        });
        if (manual) {
          try {
            await payRider({ riderId: s.riderId, tripIds: s.tripIds, note: "Manual settlement" });
            toast.success(`Marked ${naira(s.totalFee)} as paid to ${s.riderName}.`);
          } catch (e2: unknown) {
            toast.error(e2 instanceof Error ? e2.message : "Failed to record payment.");
          }
        }
      } else {
        toast.error(msg);
      }
    } finally {
      setPayingId(null);
    }
  }

  async function handlePayAll() {
    if (settlements.length === 0) {
      toast.info("All riders are settled — nothing pending.");
      return;
    }
    // Free plan: record manual settlements (no wallet / auto transfers).
    if (!isBusiness) {
      const ok = await confirm({
        title: "Mark all as paid?",
        message: `Record ${naira(displayTotal)} as paid across ${settlements.length} rider${settlements.length > 1 ? "s" : ""}. Automatic bank transfers are a Business feature.`,
        confirmText: `Mark ${naira(displayTotal)} paid`,
        icon: "cash-outline",
      });
      if (!ok) return;
      setPayingId("all");
      let failed = 0;
      for (const s of settlements) {
        try {
          await payRider({ riderId: s.riderId, tripIds: s.tripIds, note: "Manual settlement" });
        } catch {
          failed++;
        }
      }
      setPayingId(null);
      if (failed === 0) toast.success(`Marked ${naira(displayTotal)} as paid across ${settlements.length} rider${settlements.length > 1 ? "s" : ""}.`);
      else toast.info(`${settlements.length - failed} recorded, ${failed} skipped.`);
      return;
    }
    if (balance < displayTotal) {
      toast.error(
        `Fund your wallet — you need ${naira(displayTotal - balance)} more.`,
      );
      return;
    }
    const ok = await confirm({
      title: "Pay All Riders?",
      message: `Transfer ${naira(displayTotal)} across ${settlements.length} rider${settlements.length > 1 ? "s" : ""} to their bank accounts.`,
      confirmText: `Pay ${naira(displayTotal)}`,
      icon: "cash-outline",
    });
    if (!ok) return;
    setPayingId("all");
    let failures = 0;
    for (const s of settlements) {
      try {
        await payRiderTransfer({ riderId: s.riderId, tripIds: s.tripIds });
      } catch {
        failures++;
      }
    }
    setPayingId(null);
    if (failures === 0)
      toast.success(
        `Paid ${naira(displayTotal)} across ${settlements.length} rider${settlements.length > 1 ? "s" : ""}.`,
      );
    else
      toast.info(
        `${settlements.length - failures} paid, ${failures} skipped (no payout account or funds).`,
      );
  }

  const content = (
    <View style={styles.main}>
      {/* Top bar */}
      <View style={styles.topBar}>
        <View style={styles.topBarLeft}>
          <TouchableOpacity
            onPress={() => router.replace("/(owner)/profile")}
            style={{
              width: 34,
              height: 34,
              borderRadius: 17,
              backgroundColor: "rgba(255,255,255,0.12)",
              alignItems: "center",
              justifyContent: "center",
              marginRight: 4,
            }}
          >
            <Ionicons name="chevron-back" size={18} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.topBarTitle}>Payments</Text>
        </View>
        <TouchableOpacity
          style={styles.topBarAvatar}
          onPress={() => router.push("/(owner)/profile")}
        >
          <Ionicons name="person-outline" size={16} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        {/* ── Wallet balance (Business) / Upgrade banner (Free) ── */}
        {isBusiness ? (
          <View style={styles.walletCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.walletLabel}>WALLET BALANCE</Text>
              <Text style={styles.walletBalance}>
                {NAIRA}
                {balance.toLocaleString("en")}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.fundBtn}
              onPress={() => setShowFund(true)}
            >
              <Ionicons name="add-circle-outline" size={16} color="#FFFFFF" />
              <Text style={styles.fundBtnText}>Fund</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.upgradeBanner}>
            <Ionicons name="wallet-outline" size={24} color="#FFFFFF" />
            <View style={styles.upgradeBannerText}>
              <Text style={styles.upgradeBannerTitle}>Wallet & automatic payouts</Text>
              <Text style={styles.upgradeBannerSub}>
                Upgrade to Business to fund a wallet and pay riders to their banks automatically. You can still mark settlements as paid manually.
              </Text>
            </View>
            <TouchableOpacity
              style={styles.upgradeBannerBtn}
              onPress={() => router.push("/(owner)/plans")}
            >
              <Text style={styles.upgradeBannerBtnText}>Upgrade</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ── Hero card ── */}
        <View style={styles.heroCard}>
          <Text style={styles.heroLabel}>TOTAL PENDING PAYOUTS</Text>
          <View style={styles.heroAmountRow}>
            <Text style={styles.heroAmount}>
              {NAIRA}
              {displayTotal.toLocaleString("en")}
            </Text>
            <Text style={styles.heroCurrency}>NGN</Text>
          </View>
          <TouchableOpacity
            style={[styles.heroPayBtn, payingId === "all" && { opacity: 0.6 }]}
            onPress={handlePayAll}
            disabled={payingId === "all"}
          >
            {payingId === "all" ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="cash-outline" size={18} color="#FFFFFF" />
                <Text style={styles.heroPayBtnText}>Pay All Riders</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* ── Info cards ── */}
        <View style={styles.infoRow}>
          <View style={styles.infoCard}>
            <Text style={styles.infoCardLabel}>Active Riders</Text>
            <Text style={styles.infoCardValue}>{activeRiders.length}</Text>
            <View style={styles.progressBg}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${activeRatio * 100}%` as unknown as number },
                ]}
              />
            </View>
          </View>
          <View style={styles.infoCard}>
            <Text style={styles.infoCardLabel}>Total Paid Out</Text>
            <Text style={[styles.infoCardValue, { fontSize: 22 }]} numberOfLines={1} adjustsFontSizeToFit>
              {naira(paySummary?.totalPaid ?? 0)}
            </Text>
            <Text style={styles.infoCardSub}>
              {paySummary?.paidCount ?? 0} settlement{(paySummary?.paidCount ?? 0) === 1 ? "" : "s"}
            </Text>
          </View>
        </View>

        {/* ── Pending Settlements ── */}
        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>Pending Settlements</Text>
        </View>

        {settlements.length === 0 ? (
          <Text style={styles.emptyText}>
            All riders are settled — nothing pending
          </Text>
        ) : (
          settlements.map((s) => (
            <View key={s.riderId} style={styles.settlementCard}>
              <View
                style={[
                  styles.settleAvatar,
                  { backgroundColor: avatarColor(s.riderName) },
                ]}
              >
                <Text style={styles.settleAvatarText}>
                  {initials(s.riderName)}
                </Text>
              </View>
              <View style={styles.settleInfo}>
                <Text style={styles.settleName}>{s.riderName}</Text>
                <Text style={styles.settleId}>
                  ID: {riderShortId(s.riderId)}
                </Text>
                <Text style={styles.settleDeliveries}>
                  • {s.deliveryCount}{" "}
                  {s.deliveryCount > 1 ? "deliveries" : "delivery"} pending
                </Text>
              </View>
              <View style={styles.settleRight}>
                <View>
                  <Text style={styles.settleAmount}>{naira(s.totalFee)}</Text>
                  <Text style={styles.settleAmountLabel}>AGREED FEE</Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.settlePayBtn,
                    payingId === s.riderId && { opacity: 0.6 },
                  ]}
                  onPress={() => settleRider(s)}
                  disabled={payingId === s.riderId}
                >
                  {payingId === s.riderId ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Text style={styles.settlePayBtnText}>Pay</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}

        {/* ── Settlement History ── */}
        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>Settlement History</Text>
        </View>

        <View style={styles.historyTable}>
          {/* Header */}
          <View style={styles.historyHeader}>
            <Text style={[styles.historyHeaderText, styles.colBatch]}>
              BATCH ID
            </Text>
            <Text style={[styles.historyHeaderText, styles.colDate]}>DATE</Text>
            <Text style={[styles.historyHeaderText, styles.colCount]}>
              RIDERS
            </Text>
            <View style={styles.colAmount}>
              <Text style={styles.historyHeaderText}>AMOUNT</Text>
            </View>
          </View>

          {paymentList.length === 0 ? (
            <Text style={[styles.emptyText, { paddingHorizontal: 14 }]}>
              No payment history yet
            </Text>
          ) : (
            paymentList.slice(0, 8).map((p, i) => {
              const isLast = i === Math.min(paymentList.length, 8) - 1;
              const date = new Date(p._creationTime);
              return (
                <View
                  key={p._id}
                  style={[styles.historyRow, isLast && styles.historyRowLast]}
                >
                  <View style={styles.colBatch}>
                    <Text style={styles.historyCell}>{batchId(p._id)}</Text>
                  </View>
                  <View style={styles.colDate}>
                    <Text style={styles.historyCell}>
                      {date.toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </Text>
                    <Text style={styles.historyCellSub}>
                      {date.getFullYear()}
                    </Text>
                  </View>
                  <View style={styles.colCount}>
                    <Text style={styles.historyCell}>
                      {p.riderName.split(" ")[0]}
                    </Text>
                  </View>
                  <View style={styles.colAmount}>
                    <Text style={[styles.historyCell, { textAlign: "right" }]}>
                      {NAIRA}
                      {p.amount.toLocaleString("en", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </Text>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* ── Fund wallet modal ── */}
      <Modal visible={showFund} transparent animationType="slide">
        <ModalOverlay style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Fund Wallet</Text>
            <Text style={styles.modalSub}>
              Add money to your wallet via Paystack (card, bank transfer or
              USSD). Rider payouts are drawn from this balance.
            </Text>
            <Text style={styles.fieldLabel}>AMOUNT (₦)</Text>
            <TextInput
              style={styles.amountInput}
              placeholder="0"
              placeholderTextColor={t.placeholder}
              value={fundAmount}
              onChangeText={setFundAmount}
              keyboardType="number-pad"
              autoFocus
            />
            <View style={styles.quickRow}>
              {[5000, 10000, 25000, 50000].map((q) => (
                <TouchableOpacity
                  key={q}
                  style={styles.quickBtn}
                  onPress={() => setFundAmount(String(q))}
                >
                  <Text style={styles.quickBtnText}>
                    ₦{q.toLocaleString("en")}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity
              style={[styles.primaryBtn, funding && { opacity: 0.5 }]}
              onPress={handleFundWallet}
              disabled={funding}
            >
              {funding ? (
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
                >
                  <ActivityIndicator color={t.bg} />
                  <Text style={styles.primaryBtnText}>
                    Waiting for payment…
                  </Text>
                </View>
              ) : (
                <Text style={styles.primaryBtnText}>Continue to Paystack</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={() => setShowFund(false)}
              disabled={funding}
            >
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </ModalOverlay>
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
