import React, { useMemo, useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { useQuery, useAction } from "convex/react";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import { api } from "@/convex/_generated/api";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, type Theme } from "../../lib/theme";
import { useToast } from "../../lib/toast";

function naira(n: number) {
  return `₦${n.toLocaleString("en")}`;
}

const FREE_FEATURES = [
  { label: "Up to 2 riders", included: true },
  { label: "30 dispatches / month", included: true },
  { label: "2 delivery zones", included: true },
  { label: "Live tracking & WhatsApp", included: true },
  { label: "SMS customer alerts", included: false },
  { label: "Wallet & automatic payouts", included: false },
  { label: "Analytics & reports", included: false },
];

const BUSINESS_FEATURES = [
  { label: "Unlimited riders", included: true },
  { label: "Unlimited dispatches", included: true },
  { label: "Unlimited delivery zones", included: true },
  { label: "Live tracking & WhatsApp", included: true },
  { label: "SMS customer alerts", included: true },
  { label: "Wallet & automatic payouts", included: true },
  { label: "Analytics & reports", included: true },
];

function createStyles(t: Theme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bgSecondary },
    header: {
      backgroundColor: "#000000",
      flexDirection: "row", alignItems: "center", gap: 12,
      paddingHorizontal: 16, paddingTop: 52, paddingBottom: 16,
    },
    backBtn: {
      width: 36, height: 36, borderRadius: 18,
      backgroundColor: "rgba(255,255,255,0.12)",
      alignItems: "center", justifyContent: "center",
    },
    headerTitle: { color: "#FFFFFF", fontSize: 17, fontWeight: "700" },
    body: { padding: 16, paddingBottom: 40 },

    // Current plan badge
    planRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 6 },
    planBadge: {
      flexDirection: "row", alignItems: "center", gap: 6,
      paddingHorizontal: 12, paddingVertical: 6, borderRadius: 100,
    },
    planBadgeText: { fontSize: 13, fontWeight: "800", letterSpacing: 0.3 },
    renewText: { fontSize: 13, color: t.textSecondary, marginBottom: 18 },

    // Usage
    usageCard: {
      backgroundColor: t.surface, borderRadius: 16, padding: 18,
      borderWidth: 1, borderColor: t.border, marginBottom: 20,
    },
    usageTitle: { fontSize: 11, fontWeight: "800", color: t.textSecondary, letterSpacing: 0.6, marginBottom: 14 },
    usageItem: { marginBottom: 14 },
    usageItemLast: { marginBottom: 0 },
    usageLabelRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 6 },
    usageLabel: { fontSize: 13, color: t.text, fontWeight: "500" },
    usageValue: { fontSize: 13, color: t.textSecondary, fontWeight: "600" },
    barBg: { height: 6, backgroundColor: t.bgTertiary, borderRadius: 3, overflow: "hidden" },
    barFill: { height: 6, borderRadius: 3 },

    // Comparison cards
    compareCard: {
      backgroundColor: t.surface, borderRadius: 16, padding: 18,
      borderWidth: 1, borderColor: t.border, marginBottom: 14,
    },
    compareCardActive: { borderColor: t.text, borderWidth: 2 },
    compareHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 },
    compareName: { fontSize: 16, fontWeight: "800", color: t.text },
    comparePrice: { fontSize: 15, fontWeight: "800", color: t.text },
    comparePriceUnit: { fontSize: 12, color: t.textSecondary, fontWeight: "500" },
    currentTag: {
      fontSize: 10, fontWeight: "800", color: t.success,
      backgroundColor: t.successLight, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 100,
    },
    featureRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6 },
    featureText: { fontSize: 13, flex: 1 },

    upgradeBtn: {
      backgroundColor: t.text, borderRadius: 12, paddingVertical: 16,
      alignItems: "center", flexDirection: "row", justifyContent: "center", gap: 8, marginTop: 6,
    },
    upgradeBtnText: { color: t.bg, fontWeight: "800", fontSize: 15 },
    note: { fontSize: 12, color: t.textTertiary, textAlign: "center", marginTop: 14, lineHeight: 18 },
  });
}

export default function PlansScreen() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const router = useRouter();
  const toast = useToast();

  const plan = useQuery(api.subscriptions.getMyPlan);
  const initializeSubscription = useAction(api.paystack.initializeSubscription);
  const verifySubscription = useAction(api.paystack.verifySubscription);
  const reconcileSubscription = useAction(api.paystack.reconcileSubscription);

  const [upgrading, setUpgrading] = useState(false);

  // Recover an upgrade that completed but wasn't confirmed (e.g. tab closed early)
  useEffect(() => {
    reconcileSubscription({})
      .then((r) => { if (r.activated) toast.success("Business plan activated."); })
      .catch(() => {});
  }, []);

  const isBusiness = plan?.plan === "business";
  const price = plan?.price ?? 7500;

  async function handleUpgrade() {
    setUpgrading(true);
    try {
      const returnUrl = Linking.createURL("(owner)/plans");
      const { authorizationUrl, reference } = await initializeSubscription({ callbackUrl: returnUrl });
      // openAuthSessionAsync auto-closes the in-app browser when Paystack redirects back to returnUrl.
      WebBrowser.openAuthSessionAsync(authorizationUrl, returnUrl).catch(() => {});
      toast.info("Complete payment in the Paystack window…");

      let done = false;
      for (let i = 0; i < 24; i++) {
        await new Promise((r) => setTimeout(r, 2500)); // ~60s total
        try {
          const result = await verifySubscription({ reference });
          if (result.success) {
            toast.success("You're on Business now — everything's unlocked! 🎉");
            done = true;
            break;
          }
        } catch {
          // keep polling
        }
      }
      if (!done) {
        toast.info("Payment not confirmed yet. It'll activate once Paystack settles it.");
      }
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Could not start payment.");
    } finally {
      setUpgrading(false);
    }
  }

  const limits = plan?.limits ?? { riders: 2, tripsPerMonth: 30, zones: 2 };
  const usage = plan?.usage ?? { riders: 0, tripsThisMonth: 0, zones: 0 };

  const usageBars = [
    { label: "Riders", used: usage.riders, max: limits.riders },
    { label: "Dispatches this month", used: usage.tripsThisMonth, max: limits.tripsPerMonth },
    { label: "Delivery zones", used: usage.zones, max: limits.zones },
  ];

  const renewDate = plan?.currentPeriodEnd
    ? new Date(plan.currentPeriodEnd).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })
    : null;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.replace("/(owner)/profile")}>
          <Ionicons name="chevron-back" size={18} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Plan & Billing</Text>
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        {/* Current plan */}
        <View style={styles.planRow}>
          <Text style={{ fontSize: 13, color: t.textSecondary }}>Current plan</Text>
          <View style={[styles.planBadge, { backgroundColor: isBusiness ? t.text : t.bgTertiary }]}>
            <Ionicons
              name={isBusiness ? "star" : "leaf-outline"}
              size={13}
              color={isBusiness ? t.bg : t.textSecondary}
            />
            <Text style={[styles.planBadgeText, { color: isBusiness ? t.bg : t.textSecondary }]}>
              {isBusiness ? "BUSINESS" : "FREE"}
            </Text>
          </View>
        </View>
        {isBusiness && renewDate && (
          <Text style={styles.renewText}>Renews on {renewDate}</Text>
        )}
        {!isBusiness && (
          <Text style={styles.renewText}>Upgrade anytime to unlock the full toolkit.</Text>
        )}

        {/* Usage (only meaningful on Free, but shown always) */}
        {!isBusiness && (
          <View style={styles.usageCard}>
            <Text style={styles.usageTitle}>YOUR USAGE THIS MONTH</Text>
            {usageBars.map((u, i) => {
              const ratio = u.max > 0 ? Math.min(1, u.used / u.max) : 0;
              const danger = u.used >= u.max;
              return (
                <View key={u.label} style={i === usageBars.length - 1 ? styles.usageItemLast : styles.usageItem}>
                  <View style={styles.usageLabelRow}>
                    <Text style={styles.usageLabel}>{u.label}</Text>
                    <Text style={[styles.usageValue, danger && { color: t.danger }]}>
                      {u.used} / {u.max}
                    </Text>
                  </View>
                  <View style={styles.barBg}>
                    <View style={[styles.barFill, { width: `${ratio * 100}%`, backgroundColor: danger ? t.danger : t.text }]} />
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* Business card */}
        <View style={[styles.compareCard, isBusiness && styles.compareCardActive]}>
          <View style={styles.compareHeader}>
            <Text style={styles.compareName}>Business</Text>
            {isBusiness ? (
              <Text style={styles.currentTag}>CURRENT</Text>
            ) : (
              <Text style={styles.comparePrice}>
                {naira(price)}<Text style={styles.comparePriceUnit}> /mo</Text>
              </Text>
            )}
          </View>
          {BUSINESS_FEATURES.map((f) => (
            <View key={f.label} style={styles.featureRow}>
              <Ionicons name="checkmark-circle" size={18} color={t.success} />
              <Text style={[styles.featureText, { color: t.text }]}>{f.label}</Text>
            </View>
          ))}
          {!isBusiness && (
            <TouchableOpacity
              style={[styles.upgradeBtn, upgrading && { opacity: 0.6 }]}
              onPress={handleUpgrade}
              disabled={upgrading}
            >
              {upgrading ? (
                <>
                  <ActivityIndicator color={t.bg} />
                  <Text style={styles.upgradeBtnText}>Waiting for payment…</Text>
                </>
              ) : (
                <>
                  <Ionicons name="rocket-outline" size={18} color={t.bg} />
                  <Text style={styles.upgradeBtnText}>Upgrade — {naira(price)}/mo</Text>
                </>
              )}
            </TouchableOpacity>
          )}
          {isBusiness && (
            <TouchableOpacity
              style={[styles.upgradeBtn, upgrading && { opacity: 0.6 }]}
              onPress={handleUpgrade}
              disabled={upgrading}
            >
              {upgrading ? (
                <ActivityIndicator color={t.bg} />
              ) : (
                <Text style={styles.upgradeBtnText}>Renew / Extend 30 days</Text>
              )}
            </TouchableOpacity>
          )}
        </View>

        {/* Free card */}
        <View style={[styles.compareCard, !isBusiness && styles.compareCardActive]}>
          <View style={styles.compareHeader}>
            <Text style={styles.compareName}>Free</Text>
            {!isBusiness ? (
              <Text style={styles.currentTag}>CURRENT</Text>
            ) : (
              <Text style={styles.comparePrice}>₦0</Text>
            )}
          </View>
          {FREE_FEATURES.map((f) => (
            <View key={f.label} style={styles.featureRow}>
              <Ionicons
                name={f.included ? "checkmark-circle" : "close-circle"}
                size={18}
                color={f.included ? t.success : t.textTertiary}
              />
              <Text style={[styles.featureText, { color: f.included ? t.text : t.textTertiary }]}>
                {f.label}
              </Text>
            </View>
          ))}
        </View>

        <Text style={styles.note}>
          Billed as a one-time ₦{price.toLocaleString("en")} charge for 30 days via Paystack.
          No auto-renewal — you're in control. Renew anytime before your plan ends.
        </Text>
      </ScrollView>
    </View>
  );
}
