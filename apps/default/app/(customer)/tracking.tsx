import React, { useMemo, useEffect, useRef, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Animated,
  Platform,
  TouchableOpacity,
} from "react-native";
import { useQuery, useMutation, useAction } from "convex/react";
import { useRouter } from "expo-router";
import { api } from "@/convex/_generated/api";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, statusBadge, type Theme } from "../../lib/theme";
import { VELO_MAP_STYLE } from "../../lib/mapStyle";
import SmoothMarker from "../../components/SmoothMarker";
import { trimRoute, type LatLng } from "../../lib/route";

// react-native-maps only works on native
let MapView: React.ComponentType<{
  ref?: React.Ref<any>;
  style?: object;
  region?: object;
  initialRegion?: object;
  children?: React.ReactNode;
  showsUserLocation?: boolean;
  customMapStyle?: object[];
  mapPadding?: { top?: number; right?: number; bottom?: number; left?: number };
}> | null = null;
let Marker: React.ComponentType<{
  coordinate: { latitude: number; longitude: number };
  title?: string;
  description?: string;
  pinColor?: string;
  anchor?: { x: number; y: number };
  children?: React.ReactNode;
}> | null = null;
let Polyline: React.ComponentType<{
  coordinates: { latitude: number; longitude: number }[];
  strokeColor?: string;
  strokeWidth?: number;
  lineDashPattern?: number[];
}> | null = null;

if (Platform.OS !== "web") {
  const maps = require("react-native-maps");
  MapView = maps.default;
  Marker = maps.Marker;
  Polyline = maps.Polyline;
}

// ─── Helpers ────────────────────────────────────────────────────────────────

const PROGRESS_STEPS = [
  { key: "pending", label: "Order Placed", icon: "receipt-outline" as const },
  { key: "assigned", label: "Rider Accepted", icon: "bicycle-outline" as const },
  { key: "picked_up", label: "Package Picked Up", icon: "cube-outline" as const },
  { key: "in_transit", label: "On the Way", icon: "car-outline" as const },
  { key: "delivered", label: "Delivered", icon: "checkmark-circle-outline" as const },
];
const STATUS_ORDER = ["pending", "assigned", "picked_up", "in_transit", "delivered"];

const STATUS_MESSAGES: Record<string, string> = {
  pending: "Finding a rider for your order…",
  assigned: "Rider accepted! Heading to pickup.",
  picked_up: "Package picked up — rider is on the way!",
  in_transit: "Your delivery is almost there!",
  delivered: "Delivered! Thank you for your order.",
  cancelled: "This trip was cancelled.",
};

const STATUS_ICON: Record<string, keyof typeof Ionicons.glyphMap> = {
  pending: "hourglass-outline",
  assigned: "bicycle-outline",
  picked_up: "cube-outline",
  in_transit: "car-outline",
  delivered: "checkmark-circle",
  cancelled: "close-circle-outline",
};

/** Haversine straight-line distance in km */
function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Estimated minutes given distance and vehicle type */
function estimateMinutes(distKm: number, vehicleType: string): number {
  const speed: Record<string, number> = { bike: 12, scooter: 25, car: 35, van: 30 };
  const kmh = speed[vehicleType] ?? 25;
  return Math.max(1, Math.round((distKm / kmh) * 60 * 1.3));
}

type TripData = Record<string, unknown>;

function getETA(trip: TripData): { label: string; minutes: number | null } {
  const status = trip.status as string;

  // Delivered — no ETA needed
  if (status === "delivered" || status === "cancelled") return { label: "", minutes: null };

  const riderLat = trip.riderCurrentLat as number | null;
  const riderLng = trip.riderCurrentLng as number | null;
  const dropLat = trip.dropoffLat as number;
  const dropLng = trip.dropoffLng as number;
  const vehicle = (trip.riderVehicle as string) ?? "car";

  // Live calculation: rider has GPS + we have dropoff coords
  if (riderLat && riderLng && dropLat && dropLng) {
    const distKm = haversineKm(riderLat, riderLng, dropLat, dropLng);
    const mins = estimateMinutes(distKm, vehicle);
    return { label: `~${mins} min away`, minutes: mins };
  }

  // Countdown from pickedUpAt + estimatedDurationMinutes
  const pickedUpAt = trip.pickedUpAt as number | undefined;
  const estimated = trip.estimatedDurationMinutes as number | undefined;
  if (pickedUpAt && estimated) {
    const elapsed = Math.floor((Date.now() - pickedUpAt) / 60000);
    const remaining = Math.max(0, estimated - elapsed);
    return { label: remaining === 0 ? "Arriving now" : `~${remaining} min remaining`, minutes: remaining };
  }

  // Static estimate from trip creation
  if (estimated) {
    return { label: `~${estimated} min estimated`, minutes: estimated };
  }

  return { label: "Calculating…", minutes: null };
}

// ─── Styles ─────────────────────────────────────────────────────────────────

function createStyles(t: Theme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bgSecondary },
    loading: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: t.bg },
    header: {
      backgroundColor: "#000000", paddingHorizontal: 20, paddingTop: 52, paddingBottom: 20,
      flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start",
    },
    headerTitle: { color: "#FFFFFF", fontSize: 20, fontWeight: "700" },
    headerSub: { color: "rgba(255,255,255,0.5)", fontSize: 13, marginTop: 2 },
    bellBtn: { position: "relative", padding: 2 },
    bellBadge: {
      position: "absolute", top: -4, right: -4,
      minWidth: 16, height: 16, borderRadius: 8,
      backgroundColor: "#DC2626", alignItems: "center", justifyContent: "center",
      paddingHorizontal: 4, borderWidth: 1.5, borderColor: "#000000",
    },
    bellBadgeText: { color: "#FFFFFF", fontSize: 9, fontWeight: "800" },
    content: { padding: 16, paddingBottom: 40 },
    // Empty state
    emptyCard: {
      backgroundColor: t.surface, borderRadius: 20, padding: 48,
      alignItems: "center", borderWidth: 1, borderColor: t.border,
    },
    emptyTitle: { fontSize: 17, fontWeight: "700", color: t.text, marginBottom: 8, marginTop: 16 },
    emptyText: { fontSize: 14, color: t.textSecondary, textAlign: "center" },
    // Status banner
    statusBanner: {
      borderRadius: 14, padding: 14, marginBottom: 12,
      flexDirection: "row", alignItems: "center", gap: 10,
    },
    statusBannerText: { fontSize: 14, fontWeight: "600", flex: 1 },
    // Map
    mapContainer: {
      height: 240, borderRadius: 16, overflow: "hidden",
      marginBottom: 12, borderWidth: 1, borderColor: t.border,
      position: "relative",
    },
    mapPlaceholder: {
      height: 240, backgroundColor: t.bgTertiary, borderRadius: 16,
      alignItems: "center", justifyContent: "center",
      marginBottom: 12, borderWidth: 1, borderColor: t.border, gap: 6,
    },
    mapPlaceholderText: { fontSize: 14, fontWeight: "600", color: t.text },
    mapPlaceholderSub: { fontSize: 12, color: t.textSecondary },
    // ETA overlay on map
    etaOverlay: {
      position: "absolute", bottom: 12, left: 12, right: 12,
      backgroundColor: "rgba(0,0,0,0.72)", borderRadius: 10,
      padding: 10, flexDirection: "row", alignItems: "center", gap: 8,
    },
    etaOverlayText: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },
    etaOverlayPulse: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#22C55E" },
    // Progress
    progressCard: {
      backgroundColor: t.surface, borderRadius: 16, padding: 18,
      marginBottom: 12, borderWidth: 1, borderColor: t.border,
    },
    progressCardTitle: { fontSize: 13, fontWeight: "700", color: t.text, marginBottom: 16 },
    progressStep: { flexDirection: "row", alignItems: "flex-start", gap: 14, marginBottom: 2 },
    progressLeft: { alignItems: "center", width: 28 },
    progressDot: {
      width: 28, height: 28, borderRadius: 14, backgroundColor: t.bgTertiary,
      borderWidth: 1.5, borderColor: t.border, alignItems: "center", justifyContent: "center",
    },
    progressDotDone: { backgroundColor: t.text, borderColor: t.text },
    progressDotCurrent: { backgroundColor: t.accent, borderColor: t.accent },
    progressLine: { width: 2, height: 22, backgroundColor: t.border, marginTop: 2 },
    progressLineDone: { backgroundColor: t.text },
    progressLabel: { fontSize: 13, color: t.textSecondary, paddingBottom: 20, paddingTop: 5 },
    progressLabelDone: { color: t.text },
    progressLabelCurrent: { color: t.accent, fontWeight: "700" },
    // Rider card
    riderCard: {
      backgroundColor: t.surface, borderRadius: 16, padding: 16,
      flexDirection: "row", alignItems: "center", gap: 14,
      marginBottom: 12, borderWidth: 1, borderColor: t.border,
    },
    riderAvatar: {
      width: 48, height: 48, borderRadius: 24, backgroundColor: t.text,
      alignItems: "center", justifyContent: "center",
    },
    riderAvatarText: { fontSize: 20, fontWeight: "800", color: t.bg },
    riderName: { fontSize: 15, fontWeight: "700", color: t.text },
    riderMeta: { fontSize: 12, color: t.textSecondary, marginTop: 2 },
    riderRating: {
      flexDirection: "row", alignItems: "center", gap: 3, marginTop: 4,
    },
    riderRatingText: { fontSize: 12, color: "#D97706", fontWeight: "700" },
    statusPill: { borderRadius: 100, paddingHorizontal: 10, paddingVertical: 4, marginLeft: "auto" },
    statusPillText: { fontSize: 11, fontWeight: "700" },
    // Details card
    detailsCard: {
      backgroundColor: t.surface, borderRadius: 16, padding: 16,
      marginBottom: 12, borderWidth: 1, borderColor: t.border,
    },
    detailsTitle: { fontSize: 13, fontWeight: "700", color: t.text, marginBottom: 14 },
    addrRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
    addrDot: { width: 10, height: 10, borderRadius: 5, marginTop: 4 },
    addrConnector: { height: 18, width: 2, backgroundColor: t.border, marginLeft: 4, marginVertical: 4 },
    addrLabel: { fontSize: 10, fontWeight: "800", color: t.textSecondary, letterSpacing: 0.5 },
    addrValue: { fontSize: 13, color: t.text, fontWeight: "500", marginTop: 2 },
    // Notifications
    notifSection: { marginTop: 4 },
    notifSectionTitle: { fontSize: 12, fontWeight: "700", color: t.textSecondary, letterSpacing: 0.5, marginBottom: 10 },
    notifPanel: {
      backgroundColor: t.surface, borderRadius: 14, overflow: "hidden",
      borderWidth: 1, borderColor: t.border,
    },
    notifItem: {
      flexDirection: "row", alignItems: "flex-start", gap: 12,
      padding: 14, borderBottomWidth: 1, borderBottomColor: t.border,
    },
    notifItemLast: { borderBottomWidth: 0 },
    notifDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: t.accent, marginTop: 4 },
    notifDotRead: { backgroundColor: t.border },
    notifMsg: { fontSize: 13, color: t.text, flex: 1, lineHeight: 18 },
    notifTime: { fontSize: 11, color: t.textTertiary, marginTop: 3 },
    notifClearBtn: {
      paddingHorizontal: 14, paddingVertical: 12,
      flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 6,
      borderTopWidth: 1, borderTopColor: t.border,
    },
    notifClearText: { fontSize: 12, color: t.textSecondary, fontWeight: "500" },
  });
}

// ─── Pulsing dot animation ───────────────────────────────────────────────────

function PulsingDot({ color }: { color: string }) {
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
      style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color, transform: [{ scale: anim }] }}
    />
  );
}

// ─── Main component ──────────────────────────────────────────────────────────

export default function CustomerTracking() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);

  const activeTrip = useQuery(api.trips.getMyActiveCustomerTrip);
  const notifications = useQuery(api.notifications.listMine) ?? [];
  const markAllRead = useMutation(api.notifications.markAllRead);
  const mapRef = useRef<any>(null);
  const router = useRouter();

  // Re-render every minute to keep ETA countdown fresh
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 60000);
    return () => clearInterval(id);
  }, []);

  // Camera: fit rider + destination into view once, then smoothly FOLLOW the
  // rider (panning only — keeps the customer's current zoom, like Uber).
  const riderLat = activeTrip?.riderCurrentLat as number | null;
  const riderLng = activeTrip?.riderCurrentLng as number | null;
  const dropLat = activeTrip?.dropoffLat as number | undefined;
  const dropLng = activeTrip?.dropoffLng as number | undefined;
  const didFitCam = useRef(false);
  useEffect(() => {
    if (!mapRef.current || !riderLat || !riderLng) return;
    if (!didFitCam.current && dropLat && dropLng) {
      didFitCam.current = true;
      setTimeout(() => {
        mapRef.current?.fitToCoordinates?.(
          [
            { latitude: riderLat, longitude: riderLng },
            { latitude: dropLat, longitude: dropLng },
          ],
          { edgePadding: { top: 60, right: 60, bottom: 80, left: 60 }, animated: true },
        );
      }, 400);
      return;
    }
    mapRef.current.animateCamera?.({ center: { latitude: riderLat, longitude: riderLng } }, { duration: 1000 });
  }, [riderLat, riderLng, dropLat, dropLng]);

  if (activeTrip === undefined) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={t.text} />
      </View>
    );
  }

  const unreadNotifs = notifications.filter((n) => !n.isRead);
  const allNotifs = notifications.slice(0, 8);

  function timeAgo(ts: number) {
    const mins = Math.floor((Date.now() - ts) / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins}m ago`;
    if (mins < 1440) return `${Math.floor(mins / 60)}h ago`;
    return `${Math.floor(mins / 1440)}d ago`;
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 60 }}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Track Order</Text>
          <Text style={styles.headerSub}>
            {activeTrip ? "Live delivery tracking" : "No active deliveries"}
          </Text>
        </View>
        <TouchableOpacity style={styles.bellBtn} onPress={() => router.push("/(customer)/notifications")}>
          <Ionicons name="notifications-outline" size={22} color="#FFFFFF" />
          {unreadNotifs.length > 0 && (
            <View style={styles.bellBadge}>
              <Text style={styles.bellBadgeText}>{unreadNotifs.length > 9 ? "9+" : unreadNotifs.length}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.content}>
        {!activeTrip ? (
          /* ─── Empty state ─── */
          <View style={styles.emptyCard}>
            <Ionicons name="cube-outline" size={52} color={t.textTertiary} />
            <Text style={styles.emptyTitle}>No Active Order</Text>
            <Text style={styles.emptyText}>
              Your deliveries will appear here when dispatched.
            </Text>
          </View>
        ) : (
          <>
            {/* ─── Status banner ─── */}
            <StatusBanner trip={activeTrip} t={t} styles={styles} />

            {/* ─── Live map ─── */}
            <LiveMap trip={activeTrip} t={t} styles={styles} mapRef={mapRef} />

            {/* ─── Progress stepper ─── */}
            <ProgressStepper trip={activeTrip} t={t} styles={styles} />

            {/* ─── Rider card ─── */}
            {activeTrip.riderName && (
              <RiderCard trip={activeTrip} t={t} styles={styles} />
            )}

            {/* ─── Delivery addresses ─── */}
            <View style={styles.detailsCard}>
              <Text style={styles.detailsTitle}>Delivery Route</Text>
              <View style={styles.addrRow}>
                <View style={[styles.addrDot, { backgroundColor: t.success }]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.addrLabel}>PICKUP</Text>
                  <Text style={styles.addrValue}>{activeTrip.pickupAddress as string}</Text>
                </View>
              </View>
              <View style={styles.addrConnector} />
              <View style={styles.addrRow}>
                <View style={[styles.addrDot, { backgroundColor: t.danger }]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.addrLabel}>YOUR ADDRESS</Text>
                  <Text style={styles.addrValue}>{activeTrip.dropoffAddress as string}</Text>
                </View>
              </View>
            </View>
          </>
        )}

        {/* ─── Notifications panel ─── */}
        {allNotifs.length > 0 && (
          <View style={styles.notifSection}>
            <Text style={styles.notifSectionTitle}>
              NOTIFICATIONS{unreadNotifs.length > 0 ? ` · ${unreadNotifs.length} NEW` : ""}
            </Text>
            <View style={styles.notifPanel}>
              {allNotifs.map((n, i) => (
                <View
                  key={n._id}
                  style={[styles.notifItem, i === allNotifs.length - 1 && styles.notifItemLast]}
                >
                  {n.isRead ? (
                    <View style={[styles.notifDot, styles.notifDotRead]} />
                  ) : (
                    <PulsingDot color={t.accent} />
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.notifMsg}>{n.message}</Text>
                    <Text style={styles.notifTime}>{timeAgo(n._creationTime)}</Text>
                  </View>
                </View>
              ))}
              {unreadNotifs.length > 0 && (
                <TouchableOpacity
                  style={styles.notifClearBtn}
                  onPress={() => markAllRead({})}
                >
                  <Ionicons name="checkmark-done-outline" size={14} color={t.textSecondary} />
                  <Text style={styles.notifClearText}>Mark all as read</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function StatusBanner({
  trip,
  t,
  styles,
}: {
  trip: TripData;
  t: Theme;
  styles: ReturnType<typeof createStyles>;
}) {
  const status = trip.status as string;
  const badge = statusBadge(status, t);
  const message = STATUS_MESSAGES[status] ?? "Processing your order…";
  const icon = STATUS_ICON[status] ?? "time-outline";
  const isDelivered = status === "delivered";

  return (
    <View style={[styles.statusBanner, { backgroundColor: badge.bg }]}>
      {isDelivered ? (
        <Ionicons name={icon} size={20} color={badge.text} />
      ) : (
        <PulsingDot color={badge.text} />
      )}
      <Text style={[styles.statusBannerText, { color: badge.text }]}>{message}</Text>
      <Ionicons name={icon} size={16} color={badge.text} />
    </View>
  );
}


function LiveMap({
  trip,
  t,
  styles,
  mapRef,
}: {
  trip: TripData;
  mapRef: React.RefObject<any>;
  t: Theme;
  styles: ReturnType<typeof createStyles>;
}) {
  const getRoute = useAction(api.maps.getRoute);
  const riderLat = trip.riderCurrentLat as number | null;
  const riderLng = trip.riderCurrentLng as number | null;
  const dropLat = trip.dropoffLat as number;
  const dropLng = trip.dropoffLng as number;
  const hasRiderGPS = !!(riderLat && riderLng);
  const hasDestCoords = !!(dropLat && dropLng);

  const eta = getETA(trip);
  const status = trip.status as string;

  // Real road route (rider → destination). Fetched once, then trimmed locally
  // as the rider advances. Re-fetched only when the rider strays far from it
  // (a turn missed / new road) so we don't hammer the Directions API.
  const [routePoints, setRoutePoints] = useState<LatLng[]>([]);
  const routeOrigin = useRef<LatLng | null>(null);
  useEffect(() => {
    if (!hasRiderGPS || !hasDestCoords) return;
    const rider = { latitude: riderLat!, longitude: riderLng! };
    // Re-fetch if we have no route yet, or the rider moved >400m from where the
    // current route started.
    const far =
      routeOrigin.current &&
      Math.hypot(rider.latitude - routeOrigin.current.latitude, rider.longitude - routeOrigin.current.longitude) >
        0.0036; // ~400m in degrees
    if (routePoints.length > 0 && !far) return;
    routeOrigin.current = rider;
    getRoute({ originLat: rider.latitude, originLng: rider.longitude, destLat: dropLat, destLng: dropLng })
      .then((res: any) => {
        if (res?.points?.length) setRoutePoints(res.points);
      })
      .catch(() => {});
  }, [riderLat, riderLng, dropLat, dropLng, hasRiderGPS, hasDestCoords]);

  // Polyline coordinates: the trimmed road route if we have one, else a straight
  // fallback so there's always a visible path rider → destination.
  const riderPos = hasRiderGPS ? { latitude: riderLat!, longitude: riderLng! } : null;
  const routeCoords =
    routePoints.length > 1
      ? trimRoute(routePoints, riderPos)
      : hasRiderGPS && hasDestCoords
      ? [{ latitude: riderLat!, longitude: riderLng! }, { latitude: dropLat, longitude: dropLng }]
      : [];

  // Map center — prefer rider location, fall back to dropoff, then default
  const center = hasRiderGPS
    ? { latitude: riderLat!, longitude: riderLng! }
    : hasDestCoords
    ? { latitude: dropLat, longitude: dropLng }
    : { latitude: 6.5244, longitude: 3.3792 }; // Default: Lagos

  const region = { ...center, latitudeDelta: 0.04, longitudeDelta: 0.04 };

  if (Platform.OS === "web" || !MapView || !Marker) {
    return (
      <View style={styles.mapPlaceholder}>
        <Ionicons name="map-outline" size={40} color={t.textTertiary} />
        <Text style={styles.mapPlaceholderText}>
          {hasRiderGPS ? "Rider is Broadcasting Location" : "Live Map View"}
        </Text>
        <Text style={styles.mapPlaceholderSub}>
          {hasRiderGPS
            ? `${riderLat!.toFixed(4)}, ${riderLng!.toFixed(4)}`
            : "Map available on mobile app"}
        </Text>
        {eta.label ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 }}>
            <Ionicons name="time-outline" size={13} color={t.textSecondary} />
            <Text style={{ fontSize: 12, color: t.textSecondary }}>{eta.label}</Text>
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.mapContainer}>
      <MapView
        ref={mapRef}
        style={{ flex: 1 }}
        initialRegion={region}
        customMapStyle={VELO_MAP_STYLE}
        mapPadding={{ top: 0, right: 0, bottom: 40, left: 8 }}
      >
        {/* Live route along real roads, shrinking as the rider advances */}
        {routeCoords.length > 1 && Polyline && (
          <Polyline coordinates={routeCoords} strokeColor="#3B82F6" strokeWidth={4} />
        )}
        {/* Rider's current position — glides smoothly between GPS updates */}
        {hasRiderGPS && (
          <SmoothMarker
            latitude={riderLat!}
            longitude={riderLng!}
            title="Your Rider"
            duration={1200}
          >
            <View
              style={{
                width: 44, height: 44, borderRadius: 22,
                backgroundColor: "#000000",
                alignItems: "center", justifyContent: "center",
                borderWidth: 2.5, borderColor: "#FFFFFF",
              }}
            >
              <Ionicons name="bicycle" size={22} color="#FFFFFF" />
            </View>
          </SmoothMarker>
        )}
        {/* Dropoff destination */}
        {hasDestCoords && (
          <Marker
            coordinate={{ latitude: dropLat, longitude: dropLng }}
            title="Your Address"
            description={trip.dropoffAddress as string}
            pinColor="#DC2626"
          />
        )}
        {/* Pickup (only relevant before pickup) */}
        {(status === "pending" || status === "assigned") && (trip.pickupLat as number) !== 0 && (
          <Marker
            coordinate={{ latitude: trip.pickupLat as number, longitude: trip.pickupLng as number }}
            title="Pickup Location"
            description={trip.pickupAddress as string}
            pinColor="#16A34A"
          />
        )}
      </MapView>

      {/* ETA overlay chip */}
      {eta.label && status !== "delivered" && status !== "cancelled" && (
        <View style={styles.etaOverlay}>
          <Animated.View style={styles.etaOverlayPulse} />
          <Ionicons name="time-outline" size={14} color="#FFFFFF" />
          <Text style={styles.etaOverlayText}>{eta.label}</Text>
        </View>
      )}
    </View>
  );
}

function ProgressStepper({
  trip,
  t,
  styles,
}: {
  trip: TripData;
  t: Theme;
  styles: ReturnType<typeof createStyles>;
}) {
  const currentIdx = STATUS_ORDER.indexOf(trip.status as string);

  return (
    <View style={styles.progressCard}>
      <Text style={styles.progressCardTitle}>Delivery Progress</Text>
      {PROGRESS_STEPS.map((step, i) => {
        const isDone = i < currentIdx;
        const isCurrent = i === currentIdx;
        return (
          <View key={step.key} style={styles.progressStep}>
            <View style={styles.progressLeft}>
              <View
                style={[
                  styles.progressDot,
                  isDone && styles.progressDotDone,
                  isCurrent && styles.progressDotCurrent,
                ]}
              >
                {isDone ? (
                  <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                ) : isCurrent ? (
                  <Ionicons name={step.icon} size={13} color="#FFFFFF" />
                ) : (
                  <Ionicons name={step.icon} size={13} color={t.textTertiary} />
                )}
              </View>
              {i < PROGRESS_STEPS.length - 1 && (
                <View style={[styles.progressLine, (isDone || isCurrent) && styles.progressLineDone]} />
              )}
            </View>
            <Text
              style={[
                styles.progressLabel,
                isDone && styles.progressLabelDone,
                isCurrent && styles.progressLabelCurrent,
              ]}
            >
              {step.label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

function RiderCard({
  trip,
  t,
  styles,
}: {
  trip: TripData;
  t: Theme;
  styles: ReturnType<typeof createStyles>;
}) {
  const badge = statusBadge(trip.status as string, t);
  const rating = trip.riderRating as number | null;
  const stars = rating ? Math.round(rating) : 5;

  return (
    <View style={styles.riderCard}>
      <View style={styles.riderAvatar}>
        <Text style={styles.riderAvatarText}>
          {(trip.riderName as string).charAt(0).toUpperCase()}
        </Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.riderName}>{trip.riderName as string}</Text>
        <Text style={styles.riderMeta}>
          {(trip.riderVehicle as string)?.charAt(0).toUpperCase() +
            (trip.riderVehicle as string)?.slice(1)}
        </Text>
        <View style={styles.riderRating}>
          {[1, 2, 3, 4, 5].map((i) => (
            <Ionicons
              key={i}
              name={i <= stars ? "star" : "star-outline"}
              size={11}
              color={i <= stars ? "#D97706" : t.textTertiary}
            />
          ))}
          {rating ? (
            <Text style={styles.riderRatingText}> {rating.toFixed(1)}</Text>
          ) : null}
        </View>
      </View>
      <View style={[styles.statusPill, { backgroundColor: badge.bg }]}>
        <Text style={[styles.statusPillText, { color: badge.text }]}>
          {(trip.status as string).replace("_", " ").toUpperCase()}
        </Text>
      </View>
    </View>
  );
}
