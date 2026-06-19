import React, { useMemo, useRef, useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
} from "react-native";
import { useQuery, useAction } from "convex/react";
import { useLocalSearchParams } from "expo-router";
import { api } from "@/convex/_generated/api";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, type Theme } from "../../lib/theme";
import { VELO_MAP_STYLE } from "../../lib/mapStyle";
import SmoothMarker from "../../components/SmoothMarker";
import { trimRoute } from "../../lib/route";

// ─── react-native-maps (native only) ────────────────────────────────────────
let MapView: React.ComponentType<{
  ref?: React.Ref<any>;
  style?: object;
  region?: object;
  initialRegion?: object;
  customMapStyle?: object[];
  mapPadding?: { top?: number; right?: number; bottom?: number; left?: number };
  children?: React.ReactNode;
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

function createStyles(t: Theme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bg },
    header: {
      backgroundColor: "#000000",
      paddingHorizontal: 20,
      paddingTop: 52,
      paddingBottom: 16,
    },
    title: { color: "#FFFFFF", fontSize: 20, fontWeight: "700" },
    subtitle: { color: "rgba(255,255,255,0.5)", fontSize: 12, marginTop: 4 },
    mapWrap: { flex: 1 },
    map: { flex: 1 },
    mapPlaceholder: {
      flex: 1,
      backgroundColor: t.bgTertiary,
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    mapText: { fontSize: 15, fontWeight: "700", color: t.text },
    mapSub: { fontSize: 13, color: t.textSecondary },
    // Rider marker — rounded circle, same style as the dashboard mini-map
    riderMarker: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: "#000000",
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 2.5,
      borderColor: "#FFFFFF",
    },
    // Bottom route cards
    tripInfo: {
      backgroundColor: t.surface,
      borderTopWidth: 1,
      borderTopColor: t.border,
      padding: 16,
      gap: 10,
    },
    routeBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 14,
      backgroundColor: t.bgSecondary,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: t.border,
    },
    routeBtnDot: { width: 10, height: 10, borderRadius: 5 },
    routeContent: { flex: 1 },
    routeBtnLabel: {
      fontSize: 10,
      fontWeight: "800",
      color: t.textSecondary,
      letterSpacing: 0.5,
    },
    routeBtnAddr: {
      fontSize: 14,
      color: t.text,
      fontWeight: "600",
      marginTop: 2,
    },
    routeBtnNav: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: t.text,
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 7,
    },
    routeBtnNavText: { color: t.bg, fontSize: 12, fontWeight: "700" },
    noTrip: {
      backgroundColor: t.surface,
      borderTopWidth: 1,
      borderTopColor: t.border,
      padding: 24,
      alignItems: "center",
      gap: 8,
    },
    noTripText: { color: t.textSecondary, fontSize: 14, textAlign: "center" },
  });
}

export default function RiderMapScreen() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);

  const activeTrip = useQuery(api.trips.getMyActiveRiderTrip);
  const rider = useQuery(api.riders.getMyRider);
  const getDirections = useAction(api.maps.getDirections);
  // NAVIGATE buttons on the rider home land here with ?focus=pickup|dropoff
  const { focus } = useLocalSearchParams<{ focus?: string }>();

  const mapRef = useRef<any>(null);
  const focusedOnce = useRef(false);
  const [routePoints, setRoutePoints] = useState<
    { latitude: number; longitude: number }[]
  >([]);

  const riderLat = rider?.currentLatitude ?? null;
  const riderLng = rider?.currentLongitude ?? null;
  const hasGPS = !!(riderLat && riderLng);

  const status = activeTrip?.status as string | undefined;
  // Before pickup, the leg is rider → pickup; afterwards rider → dropoff.
  const headingToPickup = status === "pending" || status === "assigned";
  const destLat = activeTrip
    ? ((headingToPickup
        ? activeTrip.pickupLat
        : activeTrip.dropoffLat) as number)
    : null;
  const destLng = activeTrip
    ? ((headingToPickup
        ? activeTrip.pickupLng
        : activeTrip.dropoffLng) as number)
    : null;

  // Fetch the real road route for the current leg (re-fetches as the rider moves)
  useEffect(() => {
    if (!hasGPS || !destLat || !destLng) {
      setRoutePoints([]);
      return;
    }
    let cancelled = false;
    getDirections({
      originLat: riderLat!,
      originLng: riderLng!,
      destLat,
      destLng,
    })
      .then((pts) => {
        if (!cancelled) setRoutePoints(pts);
      })
      .catch(() => {
        if (!cancelled) setRoutePoints([]);
      });
    return () => {
      cancelled = true;
    };
    // Re-route when the leg changes or the rider has moved meaningfully
  }, [
    destLat,
    destLng,
    hasGPS,
    Math.round((riderLat ?? 0) * 500),
    Math.round((riderLng ?? 0) * 500),
  ]);

  // Camera follows the rider only while idle — with an active trip the camera
  // fits the route instead, so GPS updates don't fight the view. Pan only
  // (animateCamera center) so the rider's chosen zoom is preserved.
  useEffect(() => {
    if (!mapRef.current || !hasGPS || activeTrip) return;
    mapRef.current.animateCamera?.(
      { center: { latitude: riderLat!, longitude: riderLng! } },
      { duration: 800 },
    );
  }, [riderLat, riderLng, !!activeTrip]);

  // Fit the whole current leg (Uber-style) whenever the route updates
  useEffect(() => {
    if (!mapRef.current || routePoints.length < 2 || focusedOnce.current)
      return;
    mapRef.current.fitToCoordinates(routePoints, {
      edgePadding: { top: 60, right: 60, bottom: 60, left: 60 },
      animated: true,
    });
  }, [routePoints]);

  // Honor ?focus=pickup|dropoff from the NAVIGATE buttons (once per visit)
  useEffect(() => {
    if (!activeTrip || !focus || focusedOnce.current) return;
    const lat = (
      focus === "dropoff" ? activeTrip.dropoffLat : activeTrip.pickupLat
    ) as number;
    const lng = (
      focus === "dropoff" ? activeTrip.dropoffLng : activeTrip.pickupLng
    ) as number;
    if (!lat || !lng) return;
    focusedOnce.current = true;
    // Slight delay so the MapView is mounted before we move the camera
    setTimeout(() => focusOn(lat, lng), 400);
  }, [focus, activeTrip?._id]);

  function focusOn(lat?: number | null, lng?: number | null) {
    if (!mapRef.current || !lat || !lng) return;
    focusedOnce.current = true; // user picked a spot — don't auto-refit over it
    mapRef.current.animateToRegion(
      {
        latitude: lat,
        longitude: lng,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      },
      600,
    );
  }

  const initialRegion = {
    latitude: riderLat ?? 6.5244,
    longitude: riderLng ?? 3.3792,
    latitudeDelta: 0.03,
    longitudeDelta: 0.03,
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Route Map</Text>
        <Text style={styles.subtitle}>
          {activeTrip
            ? headingToPickup
              ? "Heading to pickup"
              : "Heading to dropoff"
            : hasGPS
              ? "You're on the map — waiting for a dispatch"
              : "Waiting for GPS…"}
        </Text>
      </View>

      <View style={styles.mapWrap}>
        {Platform.OS !== "web" && MapView && Marker ? (
          <MapView
            ref={mapRef}
            style={styles.map}
            initialRegion={initialRegion}
            customMapStyle={VELO_MAP_STYLE}
            mapPadding={{ top: 0, right: 0, bottom: 28, left: 8 }}
          >
            {/* Road route for the current leg — trimmed so it shrinks behind
                the rider as they advance, between server re-fetches */}
            {routePoints.length > 1 && Polyline && (
              <Polyline
                coordinates={trimRoute(
                  routePoints,
                  hasGPS ? { latitude: riderLat!, longitude: riderLng! } : null,
                )}
                strokeColor="#3B82F6"
                strokeWidth={4}
              />
            )}
            {/* Rider — same bike-box marker, glides between GPS updates */}
            {hasGPS && (
              <SmoothMarker
                latitude={riderLat!}
                longitude={riderLng!}
                title="You"
              >
                <View style={styles.riderMarker}>
                  <Ionicons name="bicycle" size={22} color="#FFFFFF" />
                </View>
              </SmoothMarker>
            )}
            {/* Pickup + dropoff for the active trip */}
            {activeTrip && (activeTrip.pickupLat as number) !== 0 && (
              <Marker
                coordinate={{
                  latitude: activeTrip.pickupLat as number,
                  longitude: activeTrip.pickupLng as number,
                }}
                title="Pickup"
                description={activeTrip.pickupAddress as string}
                pinColor="#16A34A"
              />
            )}
            {activeTrip && (activeTrip.dropoffLat as number) !== 0 && (
              <Marker
                coordinate={{
                  latitude: activeTrip.dropoffLat as number,
                  longitude: activeTrip.dropoffLng as number,
                }}
                title="Dropoff"
                description={activeTrip.dropoffAddress as string}
                pinColor="#DC2626"
              />
            )}
          </MapView>
        ) : (
          <View style={styles.mapPlaceholder}>
            <Ionicons name="map-outline" size={48} color={t.textTertiary} />
            <Text style={styles.mapText}>Your Route</Text>
            <Text style={styles.mapSub}>Map available in the mobile app</Text>
          </View>
        )}
      </View>

      {activeTrip ? (
        <View style={styles.tripInfo}>
          <TouchableOpacity
            style={styles.routeBtn}
            onPress={() =>
              focusOn(
                activeTrip.pickupLat as number,
                activeTrip.pickupLng as number,
              )
            }
          >
            <View
              style={[styles.routeBtnDot, { backgroundColor: t.success }]}
            />
            <View style={styles.routeContent}>
              <Text style={styles.routeBtnLabel}>PICKUP</Text>
              <Text style={styles.routeBtnAddr} numberOfLines={1}>
                {activeTrip.pickupAddress}
              </Text>
            </View>
            <View style={styles.routeBtnNav}>
              <Ionicons name="locate-outline" size={13} color={t.bg} />
              <Text style={styles.routeBtnNavText}>View</Text>
            </View>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.routeBtn}
            onPress={() =>
              focusOn(
                activeTrip.dropoffLat as number,
                activeTrip.dropoffLng as number,
              )
            }
          >
            <View style={[styles.routeBtnDot, { backgroundColor: t.danger }]} />
            <View style={styles.routeContent}>
              <Text style={styles.routeBtnLabel}>DROPOFF</Text>
              <Text style={styles.routeBtnAddr} numberOfLines={1}>
                {activeTrip.dropoffAddress}
              </Text>
            </View>
            <View style={styles.routeBtnNav}>
              <Ionicons name="locate-outline" size={13} color={t.bg} />
              <Text style={styles.routeBtnNavText}>View</Text>
            </View>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.noTrip}>
          <Ionicons name="bicycle-outline" size={28} color={t.textTertiary} />
          <Text style={styles.noTripText}>
            No active trip. Accept a dispatch to see your route.
          </Text>
        </View>
      )}
    </View>
  );
}
