import React, { useEffect, useRef, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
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
import { useRouter } from "expo-router";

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
    tripCardTopRow: {
      flexDirection: "row",
      justifyContent: "flex-end",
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

    // Mark Delivered
    deliverBtn: {
      marginHorizontal: 16,
      backgroundColor: "#000000",
      borderRadius: 14,
      paddingVertical: 18,
      alignItems: "center",
      flexDirection: "row",
      justifyContent: "center",
      gap: 10,
      marginBottom: 14,
    },
    deliverBtnGreen: { backgroundColor: t.success },
    deliverBtnText: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
    deliverBtnLoading: { opacity: 0.5 },

    // Accept / Decline buttons (for pending state)
    actionRow: { gap: 10, paddingHorizontal: 16, marginBottom: 14 },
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
  const activeTrip  = useQuery(api.trips.getMyActiveRiderTrip);
  const allTrips    = useQuery(api.trips.listMyRiderTrips) ?? [];
  const earnings    = useQuery(api.payments.getEarningsByRider);
  const notifications = useQuery(api.notifications.listMine) ?? [];

  const updateStatus    = useMutation(api.trips.updateStatus);
  const updateLocation  = useMutation(api.riders.updateLocation);
  const setRiderStatus  = useMutation(api.riders.updateStatus);
  const generateUploadUrl = useMutation(api.storage.generateUploadUrl);
  const saveDeliveryPhoto = useMutation(api.trips.saveDeliveryPhoto);

  const [photoUri, setPhotoUri]   = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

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

  async function handleAction(action: string) {
    if (!activeTrip) return;
    try {
      if (action === "accept") {
        await updateStatus({ tripId: activeTrip._id, status: "assigned" });
        toast.success("Trip accepted! Head to the pickup location.");
      } else if (action === "arrived") {
        await updateStatus({ tripId: activeTrip._id, status: "picked_up" });
        toast.success("Arrived at pickup! Collect the package.");
      } else if (action === "start") {
        await updateStatus({ tripId: activeTrip._id, status: "in_transit" });
        toast.success("Delivery started! Head to the dropoff.");
      } else if (action === "decline") {
        Alert.alert("Decline Trip", "Are you sure you want to decline?", [
          { text: "Keep", style: "cancel" },
          { text: "Decline", style: "destructive", onPress: () => {
            void updateStatus({ tripId: activeTrip._id, status: "cancelled" });
            toast.info("Trip declined.");
          }},
        ]);
      }
    } catch {
      toast.error("Failed to update trip status. Try again.");
    }
  }

  async function handleTakePhoto() {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") { toast.error("Camera access needed for delivery photos."); return; }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.7 });
    if (!result.canceled && result.assets[0]) {
      setPhotoUri(result.assets[0].uri);
      toast.success("Photo ready — tap Mark Delivered to complete.");
    }
  }

  async function handleDeliver() {
    if (!activeTrip) return;
    setUploading(true);
    try {
      if (photoUri) {
        const url = await generateUploadUrl();
        const res = await fetch(photoUri);
        const blob = await res.blob();
        const up = await fetch(url, { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: blob });
        const { storageId } = await up.json() as { storageId: string };
        await saveDeliveryPhoto({ tripId: activeTrip._id, storageId: storageId as any });
      }
      await updateStatus({ tripId: activeTrip._id, status: "delivered" });
      toast.success("Delivery complete! Great work.");
      setPhotoUri(null);
    } catch {
      toast.error("Failed to mark delivery. Please try again.");
    } finally { setUploading(false); }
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

  const mapRegion = {
    latitude: rider?.currentLatitude ?? 6.5244,
    longitude: rider?.currentLongitude ?? 3.3792,
    latitudeDelta: 0.04,
    longitudeDelta: 0.04,
  };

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

      {/* ── Section header ── */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionLabel}>CURRENT ASSIGNMENT</Text>
        <View style={styles.sectionTitleRow}>
          <Text style={styles.sectionTitle}>
            {!activeTrip ? "No Active Trip" : activeTrip.status === "pending" ? "New Dispatch" : "Active Trip"}
          </Text>
          {activeTrip && (
            <View style={styles.tripIdBadge}>
              <Text style={styles.tripIdText}>{tripId(activeTrip._id as string)}</Text>
            </View>
          )}
        </View>
      </View>

      {/* ── Main content ── */}
      {!activeTrip ? (
        /* Waiting state */
        <View style={styles.waitingCard}>
          <Ionicons name="time-outline" size={44} color={t.textTertiary} />
          <Text style={styles.waitingTitle}>Waiting for Dispatch</Text>
          <Text style={styles.waitingSubtitle}>Stay online to receive new trips from your fleet owner.</Text>
        </View>
      ) : (
        <>
          {/* Trip card */}
          <View style={styles.tripCard}>
            <View style={styles.tripCardTopRow}>
              {activeTrip.status === "pending" ? (
                <View style={styles.newDispatchChip}>
                  <Text style={styles.newDispatchText}>NEW DISPATCH</Text>
                </View>
              ) : (
                <View style={styles.inTransitChip}>
                  <Ionicons name="refresh-outline" size={12} color="#FFFFFF" />
                  <Text style={styles.inTransitText}>
                    {STATUS_LABEL[activeTrip.status as string] ?? (activeTrip.status as string).toUpperCase()}
                  </Text>
                </View>
              )}
            </View>

            {/* Pickup */}
            <View style={styles.locationBlock}>
              <View style={styles.locationRow}>
                <View style={styles.pickupIconCircle}>
                  <Ionicons name="walk-outline" size={20} color="#FFFFFF" />
                </View>
                <View style={styles.locationContent}>
                  <Text style={styles.locationLabel}>PICKUP</Text>
                  <Text style={styles.locationAddress} numberOfLines={2}>
                    {activeTrip.pickupAddress as string}
                  </Text>
                  <TouchableOpacity
                    style={styles.navigateBtn}
                    onPress={() => openMaps(activeTrip.pickupAddress as string)}
                  >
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
                  <Text style={styles.locationAddress} numberOfLines={2}>
                    {activeTrip.dropoffAddress as string}
                  </Text>
                  <TouchableOpacity
                    style={styles.navigateBtn}
                    onPress={() => openMaps(activeTrip.dropoffAddress as string)}
                  >
                    <Ionicons name="send-outline" size={13} color="#FFFFFF" />
                    <Text style={styles.navigateBtnText}>NAVIGATE</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </View>

          {/* Map */}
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
              <Text style={styles.etaText}>Est. Arrival: calculating…</Text>
            </View>
          </View>

          {/* Action buttons */}
          {activeTrip.status === "pending" && (
            <View style={styles.actionRow}>
              <TouchableOpacity style={styles.acceptBtn} onPress={() => handleAction("accept")}>
                <Ionicons name="checkmark-circle-outline" size={20} color="#FFFFFF" />
                <Text style={styles.acceptBtnText}>Accept Trip</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.declineBtn} onPress={() => handleAction("decline")}>
                <Text style={styles.declineBtnText}>Decline</Text>
              </TouchableOpacity>
            </View>
          )}
          {activeTrip.status === "assigned" && (
            <TouchableOpacity style={styles.deliverBtn} onPress={() => handleAction("arrived")}>
              <Ionicons name="location-outline" size={20} color="#FFFFFF" />
              <Text style={styles.deliverBtnText}>Arrived at Pickup</Text>
            </TouchableOpacity>
          )}
          {activeTrip.status === "picked_up" && (
            <TouchableOpacity style={styles.deliverBtn} onPress={() => handleAction("start")}>
              <Ionicons name="car-outline" size={20} color="#FFFFFF" />
              <Text style={styles.deliverBtnText}>Start Delivery</Text>
            </TouchableOpacity>
          )}
          {activeTrip.status === "in_transit" && (
            <>
              {photoUri && (
                <TouchableOpacity
                  style={[styles.deliverBtn, { backgroundColor: t.accent, marginBottom: 8 }]}
                  onPress={handleTakePhoto}
                >
                  <Ionicons name="camera-outline" size={20} color="#FFFFFF" />
                  <Text style={styles.deliverBtnText}>Retake Photo</Text>
                </TouchableOpacity>
              )}
              {!photoUri && (
                <TouchableOpacity
                  style={[styles.deliverBtn, { backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, marginBottom: 8 }]}
                  onPress={handleTakePhoto}
                >
                  <Ionicons name="camera-outline" size={20} color={t.text} />
                  <Text style={[styles.deliverBtnText, { color: t.text }]}>Take Delivery Photo</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={[styles.deliverBtn, uploading && styles.deliverBtnLoading]}
                onPress={handleDeliver}
                disabled={uploading}
              >
                {uploading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="checkmark-circle-outline" size={22} color="#FFFFFF" />
                    <Text style={styles.deliverBtnText}>
                      {photoUri ? "Mark Delivered with Photo" : "Mark Delivered"}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </>
          )}
        </>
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
