import React, { useEffect, useRef, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Linking,
} from "react-native";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import * as Location from "expo-location";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, statusBadge, type Theme } from "../../lib/theme";
import { useToast } from "../../lib/toast";
import { useConfirm } from "../../lib/confirm";
import { useRouter } from "expo-router";
import { startBackgroundLocation, stopBackgroundLocation, cacheLocationToken } from "../../lib/locationTracking";

// Straight-line distance in km between two coordinates
function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const ACTIVE_STATUSES = ["assigned", "picked_up", "in_transit"];

// ─── Helpers ─────────────────────────────────────────────────────────────────
function tripId(id: string) { return `#VLO-${id.slice(-4).toUpperCase()}`; }

const STATUS_LABEL: Record<string, string> = {
  pending:   "NEW DISPATCH",
  assigned:  "ACCEPTED",
  picked_up: "PICKED UP",
  in_transit:"IN TRANSIT",
  delivered: "DELIVERED",
};

// Dashed connector line (cross-platform)
function DashedLine() {
  return (
    <View style={{ paddingLeft: 22, paddingVertical: 4 }}>
      {Array.from({ length: 7 }).map((_, i) => (
        <View
          key={i}
          style={{ width: 2, height: 5, backgroundColor: "#AAAAAA", marginBottom: 4, borderRadius: 1 }}
        />
      ))}
    </View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────
function createStyles(t: Theme) {
  const CARD_BG = t.bg === "#FFFFFF" ? "#F0EBE3" : "#1A1A1A";
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bgSecondary },
    loading: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: t.bg },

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
    greeting: { color: "#FFFFFF", fontSize: 20, fontWeight: "800" },
    statusPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: "#1A1A1A",
      borderRadius: 100,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.15)",
    },
    statusPillAvailable: { backgroundColor: "#14532D", borderColor: "#22C55E" },
    statusDot: { width: 7, height: 7, borderRadius: 4 },
    statusPillText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700", letterSpacing: 0.3 },
    headerRight: { flexDirection: "row", alignItems: "center", gap: 12 },
    bellBtn: { position: "relative", padding: 2 },
    bellBadge: {
      position: "absolute", top: -4, right: -4,
      minWidth: 16, height: 16, borderRadius: 8,
      backgroundColor: "#DC2626",
      alignItems: "center", justifyContent: "center",
      paddingHorizontal: 4,
      borderWidth: 1.5, borderColor: "#000000",
    },
    bellBadgeText: { color: "#FFFFFF", fontSize: 9, fontWeight: "800" },

    // Section header
    sectionHeader: {
      paddingHorizontal: 20,
      paddingTop: 22,
      paddingBottom: 12,
    },
    sectionLabel: {
      fontSize: 11, fontWeight: "700", color: t.textSecondary,
      letterSpacing: 1, marginBottom: 6,
    },
    sectionTitleRow: {
      flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    },
    sectionTitle: { fontSize: 26, fontWeight: "800", color: t.text, letterSpacing: -0.5 },
    tripIdBadge: {
      backgroundColor: CARD_BG, borderRadius: 8,
      paddingHorizontal: 10, paddingVertical: 5,
      borderWidth: 1, borderColor: t.border,
    },
    tripIdText: { fontSize: 12, fontWeight: "700", color: t.textSecondary, letterSpacing: 0.5 },

    // Trip card (cream)
    tripCard: {
      backgroundColor: CARD_BG,
      marginHorizontal: 16,
      borderRadius: 16,
      padding: 16,
      borderWidth: 1,
      borderColor: t.bg === "#FFFFFF" ? "#DDD6CC" : "#2D2D2D",
      marginBottom: 12,
    },
    tripCardPending: { borderColor: t.accent, borderWidth: 2 },
    cardMetaRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    nextChip: {
      backgroundColor: t.success, borderRadius: 6,
      paddingHorizontal: 7, paddingVertical: 2,
    },
    nextChipText: { color: "#FFFFFF", fontSize: 9, fontWeight: "800", letterSpacing: 0.5 },
    distText: { fontSize: 11, fontWeight: "700", color: t.textSecondary },
    tripIdSmall: { fontSize: 11, fontWeight: "700", color: t.textTertiary },
    cardActions: { marginTop: 14, gap: 10 },
    deliverBtnGreen: { backgroundColor: t.success },
    tripCardTopRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 14,
    },
    inTransitChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      backgroundColor: "#000000",
      borderRadius: 100,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    inTransitText: { color: "#FFFFFF", fontSize: 11, fontWeight: "700", letterSpacing: 0.4 },
    newDispatchChip: {
      backgroundColor: "#2563EB",
      borderRadius: 100,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    newDispatchText: { color: "#FFFFFF", fontSize: 11, fontWeight: "800", letterSpacing: 0.5 },

    // Pickup / Dropoff rows
    locationBlock: { marginBottom: 4 },
    locationRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
    pickupIconCircle: {
      width: 44, height: 44, borderRadius: 22,
      backgroundColor: "#000000",
      alignItems: "center", justifyContent: "center",
    },
    dropoffIconCircle: {
      width: 44, height: 44, borderRadius: 22,
      backgroundColor: "transparent",
      borderWidth: 2, borderColor: "#000000",
      alignItems: "center", justifyContent: "center",
    },
    locationContent: { flex: 1, paddingTop: 2 },
    locationLabel: {
      fontSize: 10, fontWeight: "800", color: t.textSecondary,
      letterSpacing: 0.8, marginBottom: 3,
    },
    locationAddress: { fontSize: 18, fontWeight: "800", color: t.text, letterSpacing: -0.3 },
    locationCity: { fontSize: 12, color: t.textSecondary, marginTop: 2, marginBottom: 10 },
    navigateBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: "#000000",
      borderRadius: 8,
      paddingHorizontal: 16,
      paddingVertical: 10,
      alignSelf: "flex-start",
    },
    navigateBtnText: { color: "#FFFFFF", fontSize: 12, fontWeight: "800", letterSpacing: 0.8 },

    // Map
    mapSection: {
      marginHorizontal: 16,
      height: 200,
      borderRadius: 16,
      overflow: "hidden",
      backgroundColor: "#111111",
      marginBottom: 12,
      position: "relative",
    },
    mapView: { flex: 1 },
    mapPlaceholder: {
      flex: 1, backgroundColor: "#111111",
      alignItems: "center", justifyContent: "center",
    },
    etaChip: {
      position: "absolute",
      bottom: 12, left: 12,
      backgroundColor: "#FFFFFF",
      borderRadius: 8,
      paddingHorizontal: 12, paddingVertical: 7,
    },
    etaText: { fontSize: 13, fontWeight: "700", color: "#000000" },

    // Mark Delivered (inside card)
    deliverBtn: {
      backgroundColor: "#000000",
      borderRadius: 14,
      paddingVertical: 16,
      alignItems: "center",
      flexDirection: "row",
      justifyContent: "center",
      gap: 10,
    },
    deliverBtnText: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
    deliverBtnLoading: { opacity: 0.5 },

    // Accept / Decline buttons (for pending state)
    actionRow: { gap: 10 },
    acceptBtn: {
      backgroundColor: "#000000", borderRadius: 14,
      paddingVertical: 17, alignItems: "center",
      flexDirection: "row", justifyContent: "center", gap: 8,
    },
    acceptBtnText: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
    declineBtn: {
      borderRadius: 14, paddingVertical: 14, alignItems: "center",
      borderWidth: 1, borderColor: t.border, backgroundColor: t.surface,
    },
    declineBtnText: { color: t.danger, fontSize: 14, fontWeight: "600" },

    // Stats
    statsRow: { flexDirection: "row", marginHorizontal: 16, gap: 12, marginBottom: 24 },
    statCard: {
      flex: 1,
      backgroundColor: t.bg === "#FFFFFF" ? "#F0EBE3" : "#1A1A1A",
      borderRadius: 14, padding: 16,
      borderWidth: 1, borderColor: t.bg === "#FFFFFF" ? "#DDD6CC" : "#2D2D2D",
    },
    statLabel: {
      fontSize: 10, fontWeight: "800", color: t.textSecondary,
      letterSpacing: 0.8, marginBottom: 6,
    },
    statValue: { fontSize: 22, fontWeight: "800", color: t.text },

    // Waiting state
    waitingCard: {
      marginHorizontal: 16, marginBottom: 12,
      backgroundColor: t.surface,
      borderRadius: 16, padding: 32,
      alignItems: "center",
      borderWidth: 1, borderColor: t.border,
    },
    waitingTitle: { fontSize: 16, fontWeight: "700", color: t.text, marginTop: 12, marginBottom: 4 },
    waitingSubtitle: { fontSize: 13, color: t.textSecondary, textAlign: "center" },

    // Notifications
    notifPanel: {
      marginHorizontal: 16, marginBottom: 16,
      backgroundColor: t.surface, borderRadius: 14,
      overflow: "hidden", borderWidth: 1, borderColor: t.border,
    },
    notifHeader: {
      flexDirection: "row", justifyContent: "space-between", alignItems: "center",
      padding: 14, borderBottomWidth: 1, borderBottomColor: t.border,
    },
    notifTitle: { fontSize: 13, fontWeight: "700", color: t.text },
    notifClear: { fontSize: 12, color: t.textSecondary },
    notifItem: {
      flexDirection: "row", alignItems: "flex-start", gap: 10,
      padding: 14, borderBottomWidth: 1, borderBottomColor: t.border,
    },
    notifDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: t.accent, marginTop: 4 },
    notifMsg: { fontSize: 13, color: t.text, flex: 1, lineHeight: 18 },
    notifTime: { fontSize: 11, color: t.textTertiary, marginTop: 2 },
  });
}

// ─── Map (native only) ────────────────────────────────────────────────────────
let MapView: React.ComponentType<{ style?: object; region?: object; initialRegion?: object; customMapStyle?: object[]; children?: React.ReactNode }> | null = null;
let Marker: React.ComponentType<{ coordinate: { latitude: number; longitude: number }; anchor?: { x: number; y: number }; children?: React.ReactNode }> | null = null;
if (Platform.OS !== "web") {
  const maps = require("react-native-maps");
  MapView = maps.default;
  Marker = maps.Marker;
}

const DARK_MAP_STYLE = [
  { elementType: "geometry", stylers: [{ color: "#111111" }] },
  { elementType: "labels", stylers: [{ visibility: "off" }] },
  { featureType: "road", elementType: "geometry.fill", stylers: [{ color: "#333333" }] },
  { featureType: "road.highway", elementType: "geometry.fill", stylers: [{ color: "#444444" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#000000" }] },
];


// ─── Main ─────────────────────────────────────────────────────────────────────
export default function RiderHome() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const toast = useToast();
  const router = useRouter();

  const rider       = useQuery(api.riders.getMyRider);
  const allTrips    = useQuery(api.trips.listMyRiderTrips) ?? [];
  const earnings    = useQuery(api.payments.getEarningsByRider);
  const notifications = useQuery(api.notifications.listMine) ?? [];

  const updateStatus    = useMutation(api.trips.updateStatus);
  const updateLocation  = useMutation(api.riders.updateLocation);
  const setRiderStatus  = useMutation(api.riders.updateStatus);
  const getMyLocationToken = useMutation(api.riders.getMyLocationToken);
  const generateUploadUrl = useMutation(api.storage.generateUploadUrl);
  const saveDeliveryPhoto = useMutation(api.trips.saveDeliveryPhoto);
  const confirm = useConfirm();

  // Photo is tracked per-trip (rider may have several active deliveries)
  const [photoForTrip, setPhotoForTrip] = useState<{ id: string; uri: string } | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  useEffect(() => {
    if (Platform.OS === "web") return;
    let sub: Location.LocationSubscription | null = null;
    async function startTracking() {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;
      const loc = await Location.getCurrentPositionAsync({});
      updateLocation({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
      sub = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.Balanced, timeInterval: 7000, distanceInterval: 10 },
        (pos) => updateLocation({ latitude: pos.coords.latitude, longitude: pos.coords.longitude })
      );
    }
    startTracking();
    return () => { sub?.remove(); };
  }, []);

  // Background location: track only while online (works with the app closed).
  useEffect(() => {
    if (Platform.OS === "web" || !rider) return;
    (async () => {
      const token = await getMyLocationToken({}).catch(() => null);
      if (token) await cacheLocationToken(token);
      if (rider.status === "available") await startBackgroundLocation();
      else await stopBackgroundLocation();
    })();
  }, [rider?.status]);

  async function handleAction(tripId: string, action: string) {
    try {
      if (action === "accept") {
        await updateStatus({ tripId: tripId as any, status: "assigned" });
        toast.success("Trip accepted! It's now in your queue.");
      } else if (action === "arrived") {
        await updateStatus({ tripId: tripId as any, status: "picked_up" });
        toast.success("Marked as picked up.");
      } else if (action === "start") {
        await updateStatus({ tripId: tripId as any, status: "in_transit" });
        toast.success("Delivery started! Head to the dropoff.");
      } else if (action === "decline") {
        const ok = await confirm({
          title: "Decline Trip?",
          message: "This dispatch will be returned to your fleet owner.",
          confirmText: "Decline",
          destructive: true,
          icon: "close-circle-outline",
        });
        if (!ok) return;
        await updateStatus({ tripId: tripId as any, status: "cancelled" });
        toast.info("Trip declined.");
      }
    } catch {
      toast.error("Failed to update trip status. Try again.");
    }
  }

  async function handleTakePhoto(tripId: string) {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") { toast.error("Camera access needed for delivery photos."); return; }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.7 });
    if (!result.canceled && result.assets[0]) {
      setPhotoForTrip({ id: tripId, uri: result.assets[0].uri });
      toast.success("Photo ready — tap Mark Delivered to complete.");
    }
  }

  async function handleDeliver(tripId: string) {
    setUploadingId(tripId);
    try {
      if (photoForTrip && photoForTrip.id === tripId) {
        const url = await generateUploadUrl();
        const res = await fetch(photoForTrip.uri);
        const blob = await res.blob();
        const up = await fetch(url, { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: blob });
        const { storageId } = await up.json() as { storageId: string };
        await saveDeliveryPhoto({ tripId: tripId as any, storageId: storageId as any });
      }
      await updateStatus({ tripId: tripId as any, status: "delivered" });
      toast.success("Delivery complete! Great work.");
      setPhotoForTrip((p) => (p?.id === tripId ? null : p));
    } catch {
      toast.error("Failed to mark delivery. Please try again.");
    } finally { setUploadingId(null); }
  }

  function openMaps(address: string) {
    const enc = encodeURIComponent(address);
    const url = Platform.OS === "ios"
      ? `maps://maps.apple.com/?daddr=${enc}`
      : `https://maps.google.com/?daddr=${enc}`;
    void Linking.openURL(url);
  }

  if (rider === undefined) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={t.text} />
      </View>
    );
  }

  const firstName = rider?.name?.split(" ")[0] ?? "Rider";
  const isAvailable = rider?.status === "available";
  const todayTrips = allTrips.filter(
    (trip: Record<string, unknown>) => (trip._creationTime as number) >= new Date().setHours(0, 0, 0, 0)
  );
  const todayDone = todayTrips.filter((t: Record<string, unknown>) => t.status === "delivered").length;
  const todayEarnings = earnings?.thisMonthEarned ?? 0;
  const unreadNotifs = notifications.filter((n) => !n.isRead);

  // Newly dispatched trips awaiting accept/decline
  const pendingDispatches = (allTrips as Record<string, unknown>[]).filter(
    (trip) => trip.status === "pending"
  );

  // Accepted trips in progress — sorted by distance from rider to the next stop.
  // Before pickup the next stop is the pickup; after pickup it's the dropoff.
  const rLat = rider?.currentLatitude;
  const rLng = rider?.currentLongitude;
  const activeQueue = (allTrips as Record<string, unknown>[])
    .filter((trip) => ACTIVE_STATUSES.includes(trip.status as string))
    .map((trip) => {
      const beforePickup = trip.status === "assigned";
      const tLat = (beforePickup ? trip.pickupLat : trip.dropoffLat) as number;
      const tLng = (beforePickup ? trip.pickupLng : trip.dropoffLng) as number;
      const dist =
        rLat && rLng && tLat && tLng ? haversineKm(rLat, rLng, tLat, tLng) : Number.POSITIVE_INFINITY;
      return { trip, dist };
    })
    .sort((a, b) => a.dist - b.dist);

  const mapRegion = {
    latitude: rider?.currentLatitude ?? 6.5244,
    longitude: rider?.currentLongitude ?? 3.3792,
    latitudeDelta: 0.04,
    longitudeDelta: 0.04,
  };

  function renderCard(
    trip: Record<string, unknown>,
    isPending: boolean,
    meta?: { dist: number; isNext: boolean }
  ) {
    const id = trip._id as string;
    const status = trip.status as string;
    const hasPhoto = photoForTrip?.id === id;
    const isUploading = uploadingId === id;
    const distLabel =
      meta && meta.dist !== Number.POSITIVE_INFINITY
        ? meta.dist < 1 ? `${Math.round(meta.dist * 1000)}m away` : `${meta.dist.toFixed(1)}km away`
        : null;

    return (
      <View key={id} style={[styles.tripCard, isPending && styles.tripCardPending]}>
        <View style={styles.tripCardTopRow}>
          {isPending ? (
            <View style={styles.newDispatchChip}>
              <Text style={styles.newDispatchText}>NEW DISPATCH</Text>
            </View>
          ) : (
            <View style={styles.inTransitChip}>
              <Ionicons name="refresh-outline" size={12} color="#FFFFFF" />
              <Text style={styles.inTransitText}>{STATUS_LABEL[status] ?? status.toUpperCase()}</Text>
            </View>
          )}
          <View style={styles.cardMetaRow}>
            {meta?.isNext && (
              <View style={styles.nextChip}><Text style={styles.nextChipText}>NEXT</Text></View>
            )}
            {distLabel && <Text style={styles.distText}>{distLabel}</Text>}
            <Text style={styles.tripIdSmall}>{tripId(id)}</Text>
          </View>
        </View>

        {/* Pickup */}
        <View style={styles.locationBlock}>
          <View style={styles.locationRow}>
            <View style={styles.pickupIconCircle}>
              <Ionicons name="walk-outline" size={20} color="#FFFFFF" />
            </View>
            <View style={styles.locationContent}>
              <Text style={styles.locationLabel}>PICKUP</Text>
              <Text style={styles.locationAddress} numberOfLines={2}>{trip.pickupAddress as string}</Text>
              <TouchableOpacity style={styles.navigateBtn} onPress={() => openMaps(trip.pickupAddress as string)}>
                <Ionicons name="navigate-outline" size={13} color="#FFFFFF" />
                <Text style={styles.navigateBtnText}>NAVIGATE</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        <DashedLine />

        {/* Dropoff */}
        <View style={styles.locationBlock}>
          <View style={styles.locationRow}>
            <View style={styles.dropoffIconCircle}>
              <Ionicons name="location-outline" size={20} color="#000000" />
            </View>
            <View style={styles.locationContent}>
              <Text style={styles.locationLabel}>DROPOFF</Text>
              <Text style={styles.locationAddress} numberOfLines={2}>{trip.dropoffAddress as string}</Text>
              <TouchableOpacity style={styles.navigateBtn} onPress={() => openMaps(trip.dropoffAddress as string)}>
                <Ionicons name="send-outline" size={13} color="#FFFFFF" />
                <Text style={styles.navigateBtnText}>NAVIGATE</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Per-trip actions */}
        <View style={styles.cardActions}>
          {isPending && (
            <View style={styles.actionRow}>
              <TouchableOpacity style={styles.acceptBtn} onPress={() => handleAction(id, "accept")}>
                <Ionicons name="checkmark-circle-outline" size={20} color="#FFFFFF" />
                <Text style={styles.acceptBtnText}>Accept Trip</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.declineBtn} onPress={() => handleAction(id, "decline")}>
                <Text style={styles.declineBtnText}>Decline</Text>
              </TouchableOpacity>
            </View>
          )}
          {status === "assigned" && (
            <TouchableOpacity style={styles.deliverBtn} onPress={() => handleAction(id, "arrived")}>
              <Ionicons name="location-outline" size={20} color="#FFFFFF" />
              <Text style={styles.deliverBtnText}>Arrived at Pickup</Text>
            </TouchableOpacity>
          )}
          {status === "picked_up" && (
            <TouchableOpacity style={styles.deliverBtn} onPress={() => handleAction(id, "start")}>
              <Ionicons name="car-outline" size={20} color="#FFFFFF" />
              <Text style={styles.deliverBtnText}>Start Delivery</Text>
            </TouchableOpacity>
          )}
          {status === "in_transit" && (
            <>
              <TouchableOpacity
                style={[styles.deliverBtn, { backgroundColor: hasPhoto ? t.accent : t.surface, borderWidth: hasPhoto ? 0 : 1, borderColor: t.border, marginBottom: 8 }]}
                onPress={() => handleTakePhoto(id)}
              >
                <Ionicons name="camera-outline" size={20} color={hasPhoto ? "#FFFFFF" : t.text} />
                <Text style={[styles.deliverBtnText, !hasPhoto && { color: t.text }]}>
                  {hasPhoto ? "Retake Photo" : "Take Delivery Photo"}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.deliverBtn, styles.deliverBtnGreen, isUploading && styles.deliverBtnLoading]}
                onPress={() => handleDeliver(id)}
                disabled={isUploading}
              >
                {isUploading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="checkmark-circle-outline" size={22} color="#FFFFFF" />
                    <Text style={styles.deliverBtnText}>{hasPhoto ? "Mark Delivered with Photo" : "Mark Delivered"}</Text>
                  </>
                )}
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
      {/* ── Top bar ── */}
      <View style={styles.topBar}>
        <View style={styles.topBarLeft}>
          <Ionicons name="bus-outline" size={20} color="#FFFFFF" />
          <Text style={styles.greeting}>Hello {firstName}</Text>
        </View>
        <View style={styles.headerRight}>
          {/* Notification bell */}
          <TouchableOpacity style={styles.bellBtn} onPress={() => router.push("/(rider)/notifications")}>
            <Ionicons name="notifications-outline" size={22} color="#FFFFFF" />
            {unreadNotifs.length > 0 && (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>
                  {unreadNotifs.length > 9 ? "9+" : unreadNotifs.length}
                </Text>
              </View>
            )}
          </TouchableOpacity>
          {/* Availability toggle */}
          <TouchableOpacity
            style={[styles.statusPill, isAvailable && styles.statusPillAvailable]}
            onPress={() => setRiderStatus({ status: isAvailable ? "offline" : "available" })}
          >
            <View style={[styles.statusDot, { backgroundColor: isAvailable ? "#22C55E" : "#9CA3AF" }]} />
            <Text style={styles.statusPillText}>
              {rider?.status === "available" ? "AVAILABLE" : rider?.status === "busy" ? "ON TRIP" : "OFFLINE"}
            </Text>
            <Ionicons name="chevron-down" size={12} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      {/* ── Live map (rider position) ── */}
      <View style={styles.mapSection}>
        {Platform.OS !== "web" && MapView ? (
          <MapView
            style={styles.mapView}
            region={mapRegion}
            initialRegion={mapRegion}
            customMapStyle={DARK_MAP_STYLE}
          />
        ) : (
          <View style={styles.mapPlaceholder}>
            <Ionicons name="map-outline" size={36} color="rgba(255,255,255,0.2)" />
          </View>
        )}
        <View style={styles.etaChip}>
          <Text style={styles.etaText}>
            {activeQueue.length > 0 ? `${activeQueue.length} stop${activeQueue.length > 1 ? "s" : ""} • nearest first` : "Your location"}
          </Text>
        </View>
      </View>

      {/* ── New dispatches (awaiting accept) ── */}
      {pendingDispatches.length > 0 && (
        <>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionLabel}>NEW DISPATCHES</Text>
            <View style={styles.sectionTitleRow}>
              <Text style={styles.sectionTitle}>
                {pendingDispatches.length} Awaiting You
              </Text>
            </View>
          </View>
          {pendingDispatches.map((trip) => renderCard(trip, true))}
        </>
      )}

      {/* ── Active queue (sorted nearest first) ── */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionLabel}>YOUR QUEUE</Text>
        <View style={styles.sectionTitleRow}>
          <Text style={styles.sectionTitle}>
            {activeQueue.length === 0
              ? "No Active Deliveries"
              : `${activeQueue.length} Active ${activeQueue.length === 1 ? "Delivery" : "Deliveries"}`}
          </Text>
        </View>
      </View>

      {activeQueue.length === 0 && pendingDispatches.length === 0 ? (
        <View style={styles.waitingCard}>
          <Ionicons name="time-outline" size={44} color={t.textTertiary} />
          <Text style={styles.waitingTitle}>Waiting for Dispatch</Text>
          <Text style={styles.waitingSubtitle}>Stay online to receive new trips from your fleet owner.</Text>
        </View>
      ) : (
        activeQueue.map(({ trip, dist }, i) => renderCard(trip, false, { dist, isNext: i === 0 }))
      )}

      {/* ── Stats ── */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>TODAY'S EARNINGS</Text>
          <Text style={styles.statValue}>
            ₦{todayEarnings.toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>TRIPS DONE</Text>
          <Text style={styles.statValue}>{String(todayDone).padStart(2, "0")}</Text>
        </View>
      </View>

    </ScrollView>
  );
}
