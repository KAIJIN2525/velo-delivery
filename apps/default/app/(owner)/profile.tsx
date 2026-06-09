import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  useWindowDimensions,
} from "react-native";
import { useQuery } from "convex/react";
import { useAuthActions } from "@convex-dev/auth/react";
import { useRouter } from "expo-router";
import { api } from "@/convex/_generated/api";
import { Ionicons } from "@expo/vector-icons";
import OwnerSidebar from "../../components/OwnerSidebar";
import { useTheme, type Theme } from "../../lib/theme";
import { useToast } from "../../lib/toast";
import { useConfirm } from "../../lib/confirm";
import EditProfileModal from "../../components/EditProfileModal";

const CARD_BG_LIGHT = "#F2EDE4";
const AVATAR_COLORS = ["#1A2A3A", "#2A1A3A", "#1A3A2A", "#3A2A1A", "#1A1A3A"];
function avatarColor(name: string) { return AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length]; }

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
      width: 38, height: 38, borderRadius: 19,
      backgroundColor: "rgba(255,255,255,0.15)",
      alignItems: "center", justifyContent: "center",
      overflow: "hidden",
    },

    // Avatar section
    avatarSection: {
      alignItems: "center",
      paddingTop: 32, paddingBottom: 24,
      backgroundColor: t.bg,
    },
    avatarWrap: { position: "relative", marginBottom: 16 },
    avatar: {
      width: 130, height: 130, borderRadius: 20,
      alignItems: "center", justifyContent: "center",
    },
    avatarInitials: { fontSize: 46, fontWeight: "800", color: "#FFFFFF" },
    editBtn: {
      position: "absolute", bottom: -6, right: -6,
      width: 36, height: 36, borderRadius: 18,
      backgroundColor: "#111111", alignItems: "center", justifyContent: "center",
      borderWidth: 2.5, borderColor: t.bg,
    },
    profileName: { fontSize: 22, fontWeight: "800", color: t.text, marginBottom: 4 },
    profileRole: { fontSize: 14, color: t.textSecondary },

    // Stats
    statsRow: {
      flexDirection: "row", gap: 12,
      marginHorizontal: 20, marginTop: 24, marginBottom: 8,
    },
    statCard: {
      flex: 1,
      backgroundColor: isLight ? CARD_BG_LIGHT : "#1A1A1A",
      borderRadius: 14, padding: 16,
      borderWidth: 1, borderColor: isLight ? "#E4DDD3" : "#2D2D2D",
    },
    statLabel: { fontSize: 10, fontWeight: "800", color: t.textSecondary, letterSpacing: 0.8, marginBottom: 8 },
    statValue: { fontSize: 28, fontWeight: "800", color: t.text },

    // Section divider
    sectionGap: { height: 24 },

    // Menu list
    menuList: { marginHorizontal: 20, gap: 0 },
    menuItem: {
      flexDirection: "row", alignItems: "center",
      backgroundColor: t.surface, paddingHorizontal: 16, paddingVertical: 17,
      gap: 14,
      borderWidth: 1, borderColor: t.border,
      marginBottom: -1,
    },
    menuItemFirst: { borderTopLeftRadius: 14, borderTopRightRadius: 14 },
    menuItemLast: { borderBottomLeftRadius: 14, borderBottomRightRadius: 14, marginBottom: 0 },
    menuItemHighlight: { backgroundColor: "#000000", borderColor: "#000000" },
    menuIconBox: {
      width: 32, height: 32, borderRadius: 8,
      backgroundColor: isLight ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.08)",
      alignItems: "center", justifyContent: "center",
    },
    menuIconBoxHighlight: { backgroundColor: "rgba(255,255,255,0.15)" },
    menuLabel: { flex: 1, fontSize: 15, fontWeight: "500", color: t.text },
    menuLabelHighlight: { color: "#FFFFFF", fontWeight: "700" },
    nextStepBadge: {
      backgroundColor: "rgba(255,255,255,0.15)", borderRadius: 100,
      paddingHorizontal: 10, paddingVertical: 4, marginRight: 4,
    },
    nextStepText: { color: "#FFFFFF", fontSize: 11, fontWeight: "600" },

    // Logout
    logoutBtn: {
      marginHorizontal: 20, marginTop: 28, marginBottom: 8,
      borderRadius: 14, paddingVertical: 16,
      borderWidth: 1.5, borderColor: "#DC2626",
      flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    },
    logoutText: { color: "#DC2626", fontWeight: "700", fontSize: 15 },
    // Inline logout confirmation (replaces Alert.alert — works on web + native)
    logoutConfirmBox: {
      marginHorizontal: 20, marginTop: 16, marginBottom: 8,
      backgroundColor: t.surface, borderRadius: 14,
      padding: 16, borderWidth: 1, borderColor: "#DC262630",
    },
    logoutConfirmText: { fontSize: 14, color: t.text, textAlign: "center", marginBottom: 14, fontWeight: "500" },
    logoutConfirmRow: { flexDirection: "row", gap: 10 },
    logoutCancelBtn: {
      flex: 1, borderRadius: 10, paddingVertical: 12,
      alignItems: "center", backgroundColor: t.bgTertiary,
      borderWidth: 1, borderColor: t.border,
    },
    logoutCancelText: { color: t.text, fontWeight: "600", fontSize: 14 },
    logoutConfirmBtn: {
      flex: 1, borderRadius: 10, paddingVertical: 12,
      alignItems: "center", backgroundColor: "#DC2626",
    },
    logoutConfirmBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },

    // Modal
    modalOverlay: {
      flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end",
    },
    modalCard: {
      backgroundColor: t.surface,
      borderTopLeftRadius: 24, borderTopRightRadius: 24,
      padding: 24, maxHeight: "85%",
      borderTopWidth: 1, borderLeftWidth: 1, borderRightWidth: 1, borderColor: t.border,
    },
    modalHandle: {
      width: 40, height: 4, backgroundColor: t.border,
      borderRadius: 2, alignSelf: "center", marginBottom: 20,
    },
    modalTitle: { fontSize: 20, fontWeight: "800", color: t.text, marginBottom: 20 },
    modalSection: { marginBottom: 20 },
    modalLabel: { fontSize: 11, fontWeight: "700", color: t.textSecondary, letterSpacing: 0.5, marginBottom: 8 },
    modalValue: {
      backgroundColor: t.bgSecondary, borderRadius: 10,
      paddingHorizontal: 14, paddingVertical: 14,
      fontSize: 15, color: t.text, borderWidth: 1, borderColor: t.border,
    },
    modalText: { fontSize: 14, color: t.textSecondary, lineHeight: 22, marginBottom: 12 },
    modalRow: {
      flexDirection: "row", alignItems: "center",
      paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: t.border, gap: 14,
    },
    modalRowLabel: { flex: 1, fontSize: 15, color: t.text, fontWeight: "500" },
    modalRowValue: { fontSize: 14, color: t.textSecondary },
    modalCloseBtn: {
      backgroundColor: t.text, borderRadius: 12,
      paddingVertical: 14, alignItems: "center", marginTop: 8,
    },
    modalCloseBtnText: { color: t.bg, fontWeight: "700", fontSize: 15 },

    // Version badge
    versionBadge: {
      alignSelf: "center", marginBottom: 8,
      paddingHorizontal: 12, paddingVertical: 5,
      backgroundColor: t.bgTertiary, borderRadius: 100,
    },
    versionText: { fontSize: 11, color: t.textSecondary, fontWeight: "500" },
  });
}

export default function OwnerProfile() {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const router = useRouter();
  const { signOut } = useAuthActions();
  const [editOpen, setEditOpen] = useState(false);

  const profile  = useQuery(api.userProfiles.getMyProfile);
  const riders   = useQuery(api.riders.listAll) ?? [];
  const payments = useQuery(api.payments.getSummaryByOwner);
  const plan     = useQuery(api.subscriptions.getMyPlan);

  const toast = useToast();
  const confirm = useConfirm();

  const name = profile?.name ?? "Owner";
  const memberYear = profile?._creationTime
    ? new Date(profile._creationTime).getFullYear()
    : new Date().getFullYear();
  const initials = name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);

  async function handleLogout() {
    const ok = await confirm({
      title: "Log Out?",
      message: "You'll need to sign in again to access your fleet.",
      confirmText: "Log Out",
      destructive: true,
      icon: "log-out-outline",
    });
    if (!ok) return;
    try { await signOut(); } catch { /* ignore */ }
    finally { router.replace("/auth"); }
  }

  const menuItems = [
    { key: "personal",  label: "Personal Details",         icon: "person-outline" as const,        highlight: false },
    { key: "business",  label: "Business Settings",        icon: "settings-outline" as const,      highlight: false },
    { key: "zones",     label: "Delivery Zones & Pricing", icon: "map-outline" as const,           highlight: false },
    { key: "plans",     label: "Plan & Billing",           icon: "star-outline" as const,          highlight: false, badge: plan ? (plan.plan === "business" ? "Business" : "Free") : undefined },
    { key: "payments",  label: "Payment & Settlements",    icon: "cash-outline" as const,          highlight: true,  badge: "Next Step" },
    { key: "security",  label: "Security",                 icon: "shield-outline" as const,        highlight: false },
    { key: "support",   label: "Support",                  icon: "help-circle-outline" as const,   highlight: false },
  ];

  function handleMenuPress(key: string) {
    if (key === "payments") { router.push("/(owner)/payments"); return; }
    if (key === "zones") { router.push("/(owner)/zones"); return; }
    if (key === "plans") { router.push("/(owner)/plans"); return; }
    router.push(`/(owner)/profile-detail?type=${key}`);
  }

  const content = (
    <View style={styles.main}>
      {/* Top bar */}
      <View style={styles.topBar}>
        <View style={styles.topBarLeft}>
          <Ionicons name="person-circle-outline" size={24} color="#FFFFFF" />
          <Text style={styles.topBarTitle}>Profile</Text>
        </View>
        <View style={[styles.topBarAvatar, { backgroundColor: avatarColor(name) }]}>
          <Text style={{ fontSize: 13, fontWeight: "800", color: "#FFFFFF" }}>{initials}</Text>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
        {/* Avatar */}
        <View style={styles.avatarSection}>
          <View style={styles.avatarWrap}>
            <View style={[styles.avatar, { backgroundColor: avatarColor(name) }]}>
              <Text style={styles.avatarInitials}>{initials}</Text>
            </View>
            <TouchableOpacity style={styles.editBtn} onPress={() => setEditOpen(true)}>
              <Ionicons name="pencil" size={15} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
          <Text style={styles.profileName}>{name}</Text>
          <Text style={styles.profileRole}>Business Owner</Text>
        </View>

        {/* Stats */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>FLEET SIZE</Text>
            <Text style={styles.statValue}>{riders.filter((r) => r.isActive).length}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>MEMBER SINCE</Text>
            <Text style={styles.statValue}>{memberYear}</Text>
          </View>
        </View>

        <View style={styles.sectionGap} />

        {/* Menu */}
        <View style={styles.menuList}>
          {menuItems.map((item, i) => {
            const isFirst = i === 0;
            const isLast = i === menuItems.length - 1;
            return (
              <TouchableOpacity
                key={item.key}
                style={[
                  styles.menuItem,
                  isFirst && styles.menuItemFirst,
                  isLast && styles.menuItemLast,
                  item.highlight && styles.menuItemHighlight,
                ]}
                onPress={() => handleMenuPress(item.key)}
              >
                <View style={[styles.menuIconBox, item.highlight && styles.menuIconBoxHighlight]}>
                  <Ionicons
                    name={item.icon}
                    size={17}
                    color={item.highlight ? "#FFFFFF" : t.text}
                  />
                </View>
                <Text style={[styles.menuLabel, item.highlight && styles.menuLabelHighlight]}>
                  {item.label}
                </Text>
                {item.badge && (
                  <View style={styles.nextStepBadge}>
                    <Text style={styles.nextStepText}>{item.badge}</Text>
                  </View>
                )}
                <Ionicons
                  name="chevron-forward"
                  size={16}
                  color={item.highlight ? "rgba(255,255,255,0.6)" : t.textTertiary}
                />
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Logout */}
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={18} color="#DC2626" />
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>

        <View style={styles.versionBadge}>
          <Text style={styles.versionText}>Velo v1.0.0</Text>
        </View>
      </ScrollView>

      <EditProfileModal
        visible={editOpen}
        onClose={() => setEditOpen(false)}
        initialName={profile?.name ?? ""}
        initialPhone={profile?.phone ?? ""}
      />
    </View>
  );

  if (!isMobile) {
    return (
      <View style={styles.wrapper}>
        <OwnerSidebar active="profile" />
        {content}
      </View>
    );
  }

  return content;
}
