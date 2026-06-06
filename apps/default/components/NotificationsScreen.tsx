import React, { useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
} from "react-native";
import { useQuery, useMutation } from "convex/react";
import { useRouter } from "expo-router";
import { api } from "@/convex/_generated/api";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, type Theme } from "../lib/theme";

type NotifType = "dispatch" | "status_update" | "customer_message";

const ICONS: Record<NotifType, { name: keyof typeof Ionicons.glyphMap; color: string }> = {
  dispatch:        { name: "navigate-circle-outline", color: "#2563EB" },
  status_update:   { name: "sync-circle-outline",     color: "#16A34A" },
  customer_message:{ name: "chatbubble-ellipses-outline", color: "#D97706" },
};

function timeAgo(ts: number) {
  const mins = Math.floor((Date.now() - ts) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  if (mins < 1440) return `${Math.floor(mins / 60)}h ago`;
  return `${Math.floor(mins / 1440)}d ago`;
}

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
    headerTitle: { color: "#FFFFFF", fontSize: 17, fontWeight: "700", flex: 1 },
    markAllBtn: { paddingHorizontal: 8, paddingVertical: 4 },
    markAllText: { color: "rgba(255,255,255,0.7)", fontSize: 13, fontWeight: "500" },
    listContent: { padding: 16, gap: 10 },
    card: {
      flexDirection: "row", alignItems: "flex-start", gap: 12,
      backgroundColor: t.surface, borderRadius: 14, padding: 14,
      borderWidth: 1, borderColor: t.border,
    },
    cardUnread: { borderColor: t.accent + "55", backgroundColor: t.accentLight + "22" },
    iconBox: {
      width: 38, height: 38, borderRadius: 11,
      alignItems: "center", justifyContent: "center",
    },
    body: { flex: 1 },
    message: { fontSize: 14, color: t.text, lineHeight: 19, fontWeight: "500" },
    time: { fontSize: 11, color: t.textTertiary, marginTop: 4 },
    unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: t.accent, marginTop: 6 },
    emptyState: { alignItems: "center", paddingVertical: 80 },
    emptyTitle: { fontSize: 16, fontWeight: "700", color: t.text, marginTop: 14 },
    emptyText: { fontSize: 14, color: t.textSecondary, marginTop: 4, textAlign: "center" },
  });
}

export default function NotificationsScreen({ title = "Notifications" }: { title?: string }) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const router = useRouter();

  const notifications = useQuery(api.notifications.listMine) ?? [];
  const markAllRead = useMutation(api.notifications.markAllRead);
  const unread = notifications.filter((n) => !n.isRead);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={18} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {title}{unread.length > 0 ? ` (${unread.length})` : ""}
        </Text>
        {unread.length > 0 && (
          <TouchableOpacity style={styles.markAllBtn} onPress={() => markAllRead({})}>
            <Text style={styles.markAllText}>Mark all read</Text>
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        data={notifications}
        keyExtractor={(n) => n._id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="notifications-off-outline" size={48} color={t.textTertiary} />
            <Text style={styles.emptyTitle}>No notifications yet</Text>
            <Text style={styles.emptyText}>Updates about your trips will appear here.</Text>
          </View>
        }
        renderItem={({ item }) => {
          const ic = ICONS[item.type as NotifType] ?? ICONS.status_update;
          return (
            <View style={[styles.card, !item.isRead && styles.cardUnread]}>
              <View style={[styles.iconBox, { backgroundColor: ic.color + "22" }]}>
                <Ionicons name={ic.name} size={20} color={ic.color} />
              </View>
              <View style={styles.body}>
                <Text style={styles.message}>{item.message}</Text>
                <Text style={styles.time}>{timeAgo(item._creationTime)}</Text>
              </View>
              {!item.isRead && <View style={styles.unreadDot} />}
            </View>
          );
        }}
      />
    </View>
  );
}
