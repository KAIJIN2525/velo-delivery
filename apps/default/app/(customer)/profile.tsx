import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
} from "react-native";
import { useQuery } from "convex/react";
import { useRouter } from "expo-router";
import { api } from "@/convex/_generated/api";
import { useAuthActions } from "@convex-dev/auth/react";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, type Theme } from "../../lib/theme";
import { useConfirm } from "../../lib/confirm";
import EditProfileModal from "../../components/EditProfileModal";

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
    profileCard: {
      backgroundColor: t.surface,
      margin: 16,
      borderRadius: 20,
      padding: 28,
      alignItems: "center",
      borderWidth: 1,
      borderColor: t.border,
    },
    avatar: {
      width: 76,
      height: 76,
      borderRadius: 38,
      backgroundColor: t.text,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 14,
    },
    avatarText: { fontSize: 30, fontWeight: "800", color: t.bg },
    name: { fontSize: 20, fontWeight: "800", color: t.text, marginBottom: 6 },
    tripCount: { fontSize: 13, color: t.textSecondary },
    editProfileBtn: {
      flexDirection: "row", alignItems: "center", gap: 6, marginTop: 14,
      paddingHorizontal: 16, paddingVertical: 9, borderRadius: 100,
      borderWidth: 1, borderColor: t.border, backgroundColor: t.bgSecondary,
    },
    editProfileText: { fontSize: 13, fontWeight: "600", color: t.text },
    section: {
      backgroundColor: t.surface,
      borderRadius: 16,
      marginHorizontal: 16,
      marginBottom: 16,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: t.border,
    },
    row: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 15,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
    },
    rowLast: { borderBottomWidth: 0 },
    rowLabelWrap: { flexDirection: "row", alignItems: "center", gap: 10 },
    rowIcon: {
      width: 30,
      height: 30,
      borderRadius: 8,
      backgroundColor: t.bgTertiary,
      alignItems: "center",
      justifyContent: "center",
    },
    rowLabel: { fontSize: 14, color: t.text, fontWeight: "500" },
    rowRight: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1, marginLeft: 12 },
    rowValue: { fontSize: 14, color: t.textSecondary, flexShrink: 1, textAlign: "right" },
    signOutBtn: {
      marginHorizontal: 16,
      borderRadius: 14,
      paddingVertical: 15,
      alignItems: "center",
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surface,
      flexDirection: "row",
      justifyContent: "center",
      gap: 8,
    },
    signOutText: { color: t.text, fontWeight: "600", fontSize: 15 },
  });
}

export default function CustomerProfile() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const router = useRouter();
  const confirm = useConfirm();
  const [editOpen, setEditOpen] = useState(false);

  const profile = useQuery(api.userProfiles.getMyProfile);
  const customer = useQuery(api.customers.getMyCustomer);
  const { signOut } = useAuthActions();

  type Row = {
    label: string;
    value: string;
    icon: keyof typeof Ionicons.glyphMap;
    onPress?: () => void;
  };
  const rows: Row[] = [
    { label: "Phone", value: profile?.phone ?? "—", icon: "call-outline" },
    {
      label: "My Addresses",
      value: `${customer?.savedAddresses?.length ?? 0} saved`,
      icon: "location-outline",
      onPress: () => router.push("/(customer)/addresses"),
    },
    {
      label: "Notifications",
      value: "",
      icon: "notifications-outline",
      onPress: () => router.push("/(customer)/notifications"),
    },
    {
      label: "Help & Support",
      value: "",
      icon: "help-circle-outline",
      onPress: () => Linking.openURL("mailto:support@velo.app"),
    },
  ];

  async function handleSignOut() {
    const ok = await confirm({
      title: "Sign Out?",
      message: "You'll need to sign in again to track your deliveries.",
      confirmText: "Sign Out",
      destructive: true,
      icon: "log-out-outline",
    });
    if (!ok) return;
    try { await signOut(); } catch { /* ignore */ }
    finally { router.replace("/auth"); }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 60 }}>
      <View style={styles.header}>
        <Text style={styles.title}>Profile</Text>
      </View>
      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{profile?.name?.charAt(0)?.toUpperCase() ?? "C"}</Text>
        </View>
        <Text style={styles.name}>{profile?.name ?? ""}</Text>
        <Text style={styles.tripCount}>{customer?.totalTrips ?? 0} orders placed</Text>
        <TouchableOpacity style={styles.editProfileBtn} onPress={() => setEditOpen(true)}>
          <Ionicons name="pencil" size={13} color={t.text} />
          <Text style={styles.editProfileText}>Edit Profile</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        {rows.map((row, i) => {
          const isLast = i === rows.length - 1;
          const content = (
            <>
              <View style={styles.rowLabelWrap}>
                <View style={styles.rowIcon}>
                  <Ionicons name={row.icon} size={15} color={t.textSecondary} />
                </View>
                <Text style={styles.rowLabel}>{row.label}</Text>
              </View>
              <View style={styles.rowRight}>
                {!!row.value && (
                  <Text style={styles.rowValue} numberOfLines={1}>{row.value}</Text>
                )}
                {row.onPress && (
                  <Ionicons name="chevron-forward" size={16} color={t.textTertiary} />
                )}
              </View>
            </>
          );
          return row.onPress ? (
            <TouchableOpacity
              key={row.label}
              style={[styles.row, isLast && styles.rowLast]}
              onPress={row.onPress}
            >
              {content}
            </TouchableOpacity>
          ) : (
            <View key={row.label} style={[styles.row, isLast && styles.rowLast]}>
              {content}
            </View>
          );
        })}
      </View>

      <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}>
        <Ionicons name="log-out-outline" size={18} color={t.text} />
        <Text style={styles.signOutText}>Sign Out</Text>
      </TouchableOpacity>

      <EditProfileModal
        visible={editOpen}
        onClose={() => setEditOpen(false)}
        initialName={profile?.name ?? ""}
        initialPhone={profile?.phone ?? ""}
      />
    </ScrollView>
  );
}
