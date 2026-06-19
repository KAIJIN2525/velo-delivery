import React, { useMemo, useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  useWindowDimensions,
  Platform,
  Animated,
  Image,
} from "react-native";
import { useQuery } from "convex/react";
import { useRouter } from "expo-router";
import { api } from "@/convex/_generated/api";
import { Ionicons } from "@expo/vector-icons";
import OwnerSidebar from "../../components/OwnerSidebar";
import { useTheme, statusBadge, type Theme } from "../../lib/theme";
import { VELO_MAP_STYLE } from "../../lib/mapStyle";
import SmoothMarker from "../../components/SmoothMarker";

// ─── Map (native only) ──────────────────────────────────────────────────────
let MapView: React.ComponentType<{ ref?: React.Ref<any>; style?: object; region?: object; initialRegion?: object; customMapStyle?: object[]; children?: React.ReactNode }> | null = null;
if (Platform.OS !== "web") {
  const maps = require("react-native-maps");
  MapView = maps.default;
}

// ─── Constants ──────────────────────────────────────────────────────────────
const CARD_BG_LIGHT = "#F2EDE4";
const CARD_BG_DARK  = "#1A1A1A";

function createStyles(t: Theme) {
  const isLight = t.bg === "#FFFFFF";
  const cardBg = isLight ? CARD_BG_LIGHT : CARD_BG_DARK;

  return StyleSheet.create({
    root: { flex: 1, backgroundColor: t.bg },
    container: { flex: 1, flexDirection: "row" },
    main: { flex: 1, backgroundColor: t.bgSecondary },

    // Top nav bar
    topBar: {
      backgroundColor: "#000000",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingTop: 52,
      paddingBottom: 16,
    },
    topBarLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
    topBarBrand: { color: "#FFFFFF", fontSize: 16, fontWeight: "900", letterSpacing: 1 },
    planChip: {
      flexDirection: "row", alignItems: "center", gap: 4,
      paddingHorizontal: 8, paddingVertical: 3, borderRadius: 100, marginLeft: 4,
    },
    planChipFree: { backgroundColor: "rgba(255,255,255,0.15)" },
    planChipBusiness: { backgroundColor: "#FACC15" },
    planChipText: { fontSize: 10, fontWeight: "800", letterSpacing: 0.4 },
    topBarRight: { flexDirection: "row", alignItems: "center", gap: 14 },
    topBarName: { color: "#FFFFFF", fontSize: 14, fontWeight: "500" },
    bellBtn: { position: "relative", padding: 2 },
    bellBadge: {
      position: "absolute", top: -4, right: -4,
      minWidth: 16, height: 16, borderRadius: 8,
      backgroundColor: "#DC2626",
      alignItems: "center", justifyContent: "center",
      paddingHorizontal: 4, borderWidth: 1.5, borderColor: "#000000",
    },
    bellBadgeText: { color: "#FFFFFF", fontSize: 9, fontWeight: "800" },
    topBarAvatar: {
      width: 34, height: 34, borderRadius: 17,
      backgroundColor: "rgba(255,255,255,0.15)",
      alignItems: "center", justifyContent: "center",
    },

    // Page header
    pageHeader: { paddingHorizontal: 20, paddingTop: 22, paddingBottom: 8, backgroundColor: t.bg },
    pageTitle: { fontSize: 28, fontWeight: "800", color: t.text, letterSpacing: -0.5 },
    pageDate: { fontSize: 13, color: t.textSecondary, marginTop: 4 },

    // Stat cards
    statsGrid: {
      flexDirection: "row", flexWrap: "wrap",
      paddingHorizontal: 16, paddingTop: 16, gap: 10,
    },
    statCard: {
      width: "47.5%", backgroundColor: cardBg,
      borderRadius: 14, padding: 16,
    },
    statCardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 },
    statLabel: { fontSize: 11, fontWeight: "700", color: t.textSecondary, letterSpacing: 0.8 },
    statIconBox: {
      width: 32, height: 32, borderRadius: 8,
      backgroundColor: isLight ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.08)",
      alignItems: "center", justifyContent: "center",
    },
    statValue: { fontSize: 38, fontWeight: "800", color: t.text, letterSpacing: -1 },
    statValueSmall: { fontSize: 30, fontWeight: "800", color: t.text, letterSpacing: -0.5 },

    // Map section
    mapSection: { marginHorizontal: 16, marginTop: 16, borderRadius: 16, overflow: "hidden", backgroundColor: cardBg },
    mapPill: {
      position: "absolute", top: 12, left: 12, zIndex: 10,
      flexDirection: "row", alignItems: "center", gap: 6,
      backgroundColor: "#000000", borderRadius: 100,
      paddingHorizontal: 12, paddingVertical: 6,
    },
    mapPillDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#22C55E" },
    mapPillText: { color: "#FFFFFF", fontSize: 11, fontWeight: "700", letterSpacing: 0.5 },
    mapView: { height: 200 },
    mapPlaceholder: {
      height: 200, alignItems: "center", justifyContent: "center",
      backgroundColor: isLight ? "#EDE8DF" : "#1A1A1A", gap: 4,
    },
    mapPlaceholderText: { fontSize: 13, color: t.textSecondary, fontWeight: "500" },
    expandBtn: {
      position: "absolute", bottom: 12, right: 12, zIndex: 10,
      backgroundColor: "#000000", borderRadius: 8,
      paddingHorizontal: 14, paddingVertical: 9,
    },
    expandBtnText: { color: "#FFFFFF", fontSize: 11, fontWeight: "800", letterSpacing: 0.8 },

    // Custom map marker
    markerBubble: {
      width: 34, height: 34, borderRadius: 17,
      backgroundColor: "#000000",
      alignItems: "center", justifyContent: "center",
      borderWidth: 2, borderColor: "#FFFFFF",
    },

    // Activity section
    activitySection: {
      marginHorizontal: 16, marginTop: 16,
      backgroundColor: t.surface, borderRadius: 16,
      borderWidth: 1, borderColor: t.border, overflow: "hidden",
    },
    activityHeader: {
      flexDirection: "row", justifyContent: "space-between", alignItems: "center",
      paddingHorizontal: 16, paddingVertical: 14,
      borderBottomWidth: 1, borderBottomColor: t.border,
    },
    activityTitle: { fontSize: 16, fontWeight: "700", color: t.text },
    activityViewAll: { fontSize: 12, fontWeight: "700", color: t.textSecondary, letterSpacing: 0.3 },
    activityItem: {
      flexDirection: "row", alignItems: "flex-start",
      paddingHorizontal: 16, paddingVertical: 13,
      borderBottomWidth: 1, borderBottomColor: t.border, gap: 12,
    },
    activityDot: { width: 8, height: 8, borderRadius: 4, marginTop: 5 },
    activityTextWrap: { flex: 1 },
    activityText: { fontSize: 13, color: t.text, lineHeight: 18 },
    activityBold: { fontWeight: "700" },
    activityTime: { fontSize: 11, color: t.textTertiary, marginTop: 2 },

    // Efficiency card
    efficiencyCard: {
      marginHorizontal: 16, marginTop: 16, marginBottom: 24,
      backgroundColor: "#111111", borderRadius: 16, padding: 20,
    },
    efficiencyTitle: { fontSize: 16, fontWeight: "700", color: "#FFFFFF", marginBottom: 4 },
    efficiencySubtitle: { fontSize: 12, color: "rgba(255,255,255,0.5)", marginBottom: 18 },
    efficiencyRow: { flexDirection: "row" },
    efficiencyItem: { flex: 1, alignItems: "center" },
    efficiencyDivider: { width: 1, backgroundColor: "rgba(255,255,255,0.12)" },
    efficiencyValue: { fontSize: 22, fontWeight: "800", color: "#FFFFFF" },
    efficiencyLabel: { fontSize: 10, fontWeight: "700", color: "rgba(255,255,255,0.45)", marginTop: 4, letterSpacing: 0.5 },
  });
}

// ─── Pulsing dot ─────────────────────────────────────────────────────────────
function LiveDot() {
  const anim = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 1.6, duration: 700, useNativeDriver: true }),
        Animated.timing(anim, { toValue: 1, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);
  return (
    <Animated.View
      style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: "#22C55E", transform: [{ scale: anim }] }}
    />
  );
}

// ─── Activity helpers ─────────────────────────────────────────────────────────
function timeAgo(ts: number) {
  const mins = Math.floor((Date.now() - ts) / 60000);
  if (mins < 1) return "JUST NOW";
  if (mins < 60) return `${mins} MINS AGO`;
  return `${Math.floor(mins / 60)} HRS AGO`;
}

function activityColor(status: string): string {
  if (status === "delivered") return "#22C55E";
  if (status === "cancelled") return "#EF4444";
  if (status === "in_transit" || status === "picked_up") return "#000000";
  return "#9CA3AF";
}

function activityLabel(trip: Record<string, unknown>): { bold: string; rest: string } {
  const id = (trip._id as string).slice(-4).toUpperCase();
  const addr = ((trip.dropoffAddress as string) ?? "").split(",")[0];
  const status = trip.status as string;
  if (status === "delivered") return { bold: `Trip #${id}`, rest: ` delivered to ${addr}` };
  if (status === "cancelled") return { bold: "Delay Alert:", rest: ` Trip #${id} was cancelled` };
  if (status === "in_transit") return { bold: `Rider ${(trip.riderName as string)?.split(" ")[0] ?? ""}`, rest: ` started dispatch #${id}` };
  if (status === "picked_up") return { bold: `Trip #${id}`, rest: " — package picked up" };
  return { bold: `Trip #${id}`, rest: ` — ${status.replace("_", " ")}` };
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function OwnerDashboard() {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const router = useRouter();
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);

  const riders     = useQuery(api.riders.listAll) ?? [];
  const allTrips   = useQuery(api.trips.listAll) ?? [];
  const profile    = useQuery(api.userProfiles.getMyProfile);
  const unreadCount = useQuery(api.notifications.unreadCount) ?? 0;
  const plan        = useQuery(api.subscriptions.getMyPlan);

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const todayTs = today.getTime();
  const todayTrips = allTrips.filter((t: Record<string, unknown>) => (t._creationTime as number) >= todayTs);
  const completed  = todayTrips.filter((t: Record<string, unknown>) => t.status === "delivered");
  const inProgress = allTrips.filter((t: Record<string, unknown>) =>
    ["pending", "assigned", "picked_up", "in_transit"].includes(t.status as string)
  );
  const activeRiders = riders.filter((r) => r.status !== "offline" && r.isActive);
  const locatedRiders = riders.filter((r) => r.isActive && r.currentLatitude && r.currentLongitude);

  const recentActivity = [...allTrips]
    .sort((a: Record<string, unknown>, b: Record<string, unknown>) => (b._creationTime as number) - (a._creationTime as number))
    .slice(0, 5);

  // Efficiency metrics
  const delivered  = allTrips.filter((t: Record<string, unknown>) => t.status === "delivered");
  const cancelled  = allTrips.filter((t: Record<string, unknown>) => t.status === "cancelled");
  const timedTrips = delivered.filter((t: Record<string, unknown>) => t.actualDurationMinutes);
  const avgTime = timedTrips.length
    ? Math.round(timedTrips.reduce((s: number, t: Record<string, unknown>) => s + (t.actualDurationMinutes as number), 0) / timedTrips.length)
    : 0;
  const successRate = allTrips.length
    ? Math.round((delivered.length / allTrips.length) * 100)
    : 0;
  const incidentRate = allTrips.length
    ? ((cancelled.length / allTrips.length) * 100).toFixed(1)
    : "0.0";

  // Map: uncontrolled camera set once, then fit all riders into view a single
  // time. Markers glide to new positions on their own (no region prop → no snap).
  const mapInitialRegion = locatedRiders.length
    ? {
        latitude: locatedRiders.reduce((s, r) => s + r.currentLatitude!, 0) / locatedRiders.length,
        longitude: locatedRiders.reduce((s, r) => s + r.currentLongitude!, 0) / locatedRiders.length,
        latitudeDelta: 0.08, longitudeDelta: 0.08,
      }
    : { latitude: 6.5244, longitude: 3.3792, latitudeDelta: 0.08, longitudeDelta: 0.08 };

  const mapRef = useRef<any>(null);
  const didFitMap = useRef(false);
  useEffect(() => {
    if (didFitMap.current || locatedRiders.length === 0 || !mapRef.current) return;
    didFitMap.current = true;
    setTimeout(() => {
      mapRef.current?.fitToCoordinates?.(
        locatedRiders.map((r) => ({ latitude: r.currentLatitude!, longitude: r.currentLongitude! })),
        { edgePadding: { top: 50, right: 50, bottom: 50, left: 50 }, animated: true },
      );
    }, 500);
  }, [locatedRiders.length]);

  const dateLabel = new Date().toLocaleDateString("en-US", {
    weekday: undefined, year: "numeric", month: "long", day: "numeric",
  });

  const content = (
    <ScrollView style={styles.main} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>

      {/* ── Top navigation bar ── */}
      <View style={styles.topBar}>
        <View style={styles.topBarLeft}>
          <Ionicons name="bus-outline" size={20} color="#FFFFFF" />
          <Text style={styles.topBarBrand}>VELO</Text>
          {plan && (
            <TouchableOpacity
              style={[styles.planChip, plan.plan === "business" ? styles.planChipBusiness : styles.planChipFree]}
              onPress={() => router.push("/(owner)/plans")}
            >
              <Ionicons
                name={plan.plan === "business" ? "star" : "leaf-outline"}
                size={10}
                color={plan.plan === "business" ? "#000000" : "#FFFFFF"}
              />
              <Text style={[styles.planChipText, { color: plan.plan === "business" ? "#000000" : "#FFFFFF" }]}>
                {plan.plan === "business" ? "BUSINESS" : "FREE"}
              </Text>
            </TouchableOpacity>
          )}
        </View>
        <View style={styles.topBarRight}>
          <TouchableOpacity style={styles.bellBtn} onPress={() => router.push("/(owner)/notifications")}>
            <Ionicons name="notifications-outline" size={22} color="#FFFFFF" />
            {unreadCount > 0 && (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>{unreadCount > 9 ? "9+" : unreadCount}</Text>
              </View>
            )}
          </TouchableOpacity>
          <TouchableOpacity style={styles.topBarAvatar} onPress={() => router.push("/(owner)/profile")}>
            <Ionicons name="person-outline" size={16} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      {/* ── Page title ── */}
      <View style={styles.pageHeader}>
        <Text style={styles.pageTitle}>Fleet Overview</Text>
        <Text style={styles.pageDate}>Real-time logistics performance for {dateLabel}</Text>
      </View>

      {/* ── 2×2 Stats grid ── */}
      <View style={styles.statsGrid}>
        {[
          { label: "ACTIVE RIDERS", value: String(activeRiders.length), icon: "bicycle-outline" as const, large: true },
          { label: "TODAY'S TRIPS",  value: String(todayTrips.length),  icon: "swap-vertical-outline" as const, large: true },
          { label: "IN PROGRESS",    value: String(inProgress.length),  icon: "navigate-outline" as const, large: true },
          { label: "COMPLETED",      value: String(completed.length),   icon: "checkmark-circle-outline" as const, large: true },
        ].map((s) => (
          <View key={s.label} style={styles.statCard}>
            <View style={styles.statCardTop}>
              <Text style={styles.statLabel}>{s.label}</Text>
              <View style={styles.statIconBox}>
                <Ionicons name={s.icon} size={16} color={t.text} />
              </View>
            </View>
            <Text style={s.large ? styles.statValue : styles.statValueSmall}>{s.value}</Text>
          </View>
        ))}
      </View>

      {/* ── Live Fleet Map ── */}
      <View style={styles.mapSection}>
        {/* Pill overlay */}
        <View style={styles.mapPill}>
          <LiveDot />
          <Text style={styles.mapPillText}>LIVE FLEET MAP</Text>
        </View>

        {Platform.OS !== "web" && MapView ? (
          <MapView ref={mapRef} style={styles.mapView} initialRegion={mapInitialRegion} customMapStyle={VELO_MAP_STYLE}>
            {locatedRiders.map((rider) => (
              <SmoothMarker
                key={rider._id}
                latitude={rider.currentLatitude!}
                longitude={rider.currentLongitude!}
                title={rider.name}
              >
                <View style={styles.markerBubble}>
                  <Ionicons name="bicycle" size={16} color="#FFFFFF" />
                </View>
              </SmoothMarker>
            ))}
          </MapView>
        ) : (
          <View style={styles.mapPlaceholder}>
            <Ionicons name="map-outline" size={36} color={t.textTertiary} />
            <Text style={styles.mapPlaceholderText}>
              {locatedRiders.length} rider{locatedRiders.length !== 1 ? "s" : ""} broadcasting
            </Text>
          </View>
        )}

        {/* Expand button */}
        <TouchableOpacity
          style={styles.expandBtn}
          onPress={() => router.push("/(owner)/tracking")}
        >
          <Text style={styles.expandBtnText}>EXPAND TRACKING</Text>
        </TouchableOpacity>
      </View>

      {/* ── Recent Activity ── */}
      <View style={styles.activitySection}>
        <View style={styles.activityHeader}>
          <Text style={styles.activityTitle}>Recent Activity</Text>
          <TouchableOpacity onPress={() => router.push("/(owner)/active-trips")}>
            <Text style={styles.activityViewAll}>VIEW ALL</Text>
          </TouchableOpacity>
        </View>
        {recentActivity.length === 0 ? (
          <View style={{ padding: 24, alignItems: "center" }}>
            <Text style={{ color: t.textTertiary, fontSize: 13 }}>No activity yet</Text>
          </View>
        ) : (
          recentActivity.map((trip: Record<string, unknown>, i) => {
            const { bold, rest } = activityLabel(trip);
            const dotColor = activityColor(trip.status as string);
            const isLast = i === recentActivity.length - 1;
            return (
              <View key={trip._id as string} style={[styles.activityItem, isLast && { borderBottomWidth: 0 }]}>
                <View style={[styles.activityDot, { backgroundColor: dotColor }]} />
                <View style={styles.activityTextWrap}>
                  <Text style={styles.activityText}>
                    <Text style={styles.activityBold}>{bold}</Text>
                    {rest}
                  </Text>
                  <Text style={styles.activityTime}>{timeAgo(trip._creationTime as number)}</Text>
                </View>
              </View>
            );
          })
        )}
      </View>

      {/* ── Operational Efficiency ── */}
      <View style={styles.efficiencyCard}>
        <Text style={styles.efficiencyTitle}>Operational Efficiency</Text>
        <Text style={styles.efficiencySubtitle}>
          {successRate >= 90
            ? `System-wide performance is at ${successRate}% capacity.`
            : `${successRate}% success rate — review cancelled trips.`}
        </Text>
        <View style={styles.efficiencyRow}>
          <View style={styles.efficiencyItem}>
            <Text style={styles.efficiencyValue}>{avgTime > 0 ? `${avgTime}m` : "—"}</Text>
            <Text style={styles.efficiencyLabel}>AVG TIME</Text>
          </View>
          <View style={styles.efficiencyDivider} />
          <View style={styles.efficiencyItem}>
            <Text style={styles.efficiencyValue}>{allTrips.length > 0 ? `${successRate}%` : "—"}</Text>
            <Text style={styles.efficiencyLabel}>SUCCESS</Text>
          </View>
          <View style={styles.efficiencyDivider} />
          <View style={styles.efficiencyItem}>
            <Text style={styles.efficiencyValue}>{allTrips.length > 0 ? `${incidentRate}%` : "—"}</Text>
            <Text style={styles.efficiencyLabel}>INCIDENT</Text>
          </View>
        </View>
      </View>

    </ScrollView>
  );

  if (!isMobile) {
    return (
      <View style={styles.container}>
        <OwnerSidebar active="dashboard" />
        {content}
      </View>
    );
  }

  return <View style={styles.root}>{content}</View>;
}
