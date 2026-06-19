import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  Platform,
  ScrollView,
} from "react-native";
import { useQuery } from "convex/react";
import { useRouter } from "expo-router";
import { api } from "@/convex/_generated/api";
import { Ionicons } from "@expo/vector-icons";
import OwnerSidebar from "../../components/OwnerSidebar";
import { useTheme, statusBadge, type Theme } from "../../lib/theme";
import { VELO_MAP_STYLE } from "../../lib/mapStyle";
import SmoothMarker from "../../components/SmoothMarker";

// ─── react-native-maps (native only) ─────────────────────────────────────────
let MapView: React.ComponentType<{
  ref?: React.Ref<any>;
  style?: object;
  region?: object;
  initialRegion?: object;
  customMapStyle?: object[];
  onPress?: () => void;
  mapPadding?: { top?: number; right?: number; bottom?: number; left?: number };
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
  Polyline = maps.Polyline;
}

// ─── Custom map style (dark architectural — gray base, white roads) ───────────

// ─── Status config ────────────────────────────────────────────────────────────
function riderStatus(status: string) {
  if (status === "available") return { label: "ACTIVE", color: "#22C55E" };
  if (status === "busy") return { label: "ON TRIP", color: "#F59E0B" };
  return { label: "OFFLINE", color: "#9CA3AF" };
}

function createStyles(t: Theme) {
  return StyleSheet.create({
    root: { flex: 1 },
    wrapperDesktop: { flex: 1, flexDirection: "row" },
    mapContainer: { flex: 1, position: "relative" },
    map: { ...StyleSheet.absoluteFillObject },
    mapPlaceholder: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: "#5c5c5c",
      alignItems: "center",
      justifyContent: "center",
    },

    // Top header overlay
    header: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      zIndex: 10,
      backgroundColor: "#000000",
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 20,
      paddingTop: 52,
      paddingBottom: 14,
    },
    headerLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
    headerBrand: {
      color: "#FFFFFF",
      fontSize: 16,
      fontWeight: "900",
      letterSpacing: 1,
    },
    headerRight: { flexDirection: "row", alignItems: "center", gap: 14 },

    // Filter toggle (top-left below header)
    filterBtn: {
      position: "absolute",
      left: 14,
      zIndex: 10,
      width: 48,
      height: 48,
      borderRadius: 12,
      backgroundColor: "#000000",
      alignItems: "center",
      justifyContent: "center",
    },

    // Zoom controls (right side)
    zoomControls: {
      position: "absolute",
      right: 14,
      zIndex: 10,
      gap: 6,
    },
    zoomBtn: {
      width: 44,
      height: 44,
      borderRadius: 10,
      backgroundColor: "#FFFFFF",
      alignItems: "center",
      justifyContent: "center",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.15,
      shadowRadius: 4,
      elevation: 3,
    },
    zoomBtnText: {
      fontSize: 22,
      fontWeight: "300",
      color: "#000000",
      lineHeight: 26,
    },

    // Custom rider marker
    riderMarker: {
      // Rounded circle — same rider style as the dashboard mini-map
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: "#000000",
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 2.5,
      borderColor: "#FFFFFF",
    },

    // Rider list panel (slide from left)
    listPanel: {
      position: "absolute",
      left: 0,
      top: 0,
      bottom: 0,
      zIndex: 20,
      width: 260,
      backgroundColor: t.surface,
      borderRightWidth: 1,
      borderRightColor: t.border,
    },
    listPanelHeader: {
      paddingHorizontal: 16,
      paddingTop: 60,
      paddingBottom: 14,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    listPanelTitle: { fontSize: 16, fontWeight: "700", color: t.text },
    listPanelItem: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 13,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
      gap: 12,
    },
    listPanelAvatar: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: t.bgTertiary,
      alignItems: "center",
      justifyContent: "center",
    },
    listPanelAvatarText: { fontSize: 14, fontWeight: "800", color: t.text },
    listPanelName: { fontSize: 13, fontWeight: "600", color: t.text },
    listPanelSub: { fontSize: 12, color: t.textSecondary, marginTop: 1 },
    statusDot: { width: 8, height: 8, borderRadius: 4 },

    // Rider detail bottom sheet
    detailSheet: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      zIndex: 30,
      backgroundColor: t.surface,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      borderTopWidth: 1,
      borderColor: t.border,
      paddingBottom: 24,
    },
    detailHandle: {
      width: 40,
      height: 4,
      backgroundColor: t.border,
      borderRadius: 2,
      alignSelf: "center",
      marginTop: 12,
      marginBottom: 16,
    },
    detailHeader: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 20,
      gap: 14,
      marginBottom: 16,
    },
    detailAvatar: {
      width: 54,
      height: 54,
      borderRadius: 13,
      backgroundColor: "#1A1A1A",
      alignItems: "center",
      justifyContent: "center",
    },
    detailAvatarText: { fontSize: 20, fontWeight: "800", color: "#FFFFFF" },
    detailName: { fontSize: 18, fontWeight: "800", color: t.text },
    detailSub: { fontSize: 13, color: t.textSecondary, marginTop: 2 },
    detailBadge: {
      borderRadius: 8,
      paddingHorizontal: 9,
      paddingVertical: 4,
      marginTop: 5,
      alignSelf: "flex-start",
    },
    detailBadgeText: { fontSize: 11, fontWeight: "800" },
    detailDivider: {
      height: 1,
      backgroundColor: t.border,
      marginHorizontal: 20,
      marginBottom: 14,
    },
    detailSection: { paddingHorizontal: 20, gap: 10 },
    detailRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      backgroundColor: t.bgSecondary,
      borderRadius: 10,
      padding: 12,
      gap: 10,
    },
    detailRowLabel: {
      fontSize: 10,
      fontWeight: "700",
      color: t.textSecondary,
      letterSpacing: 0.5,
      marginBottom: 3,
    },
    detailRowValue: { fontSize: 13, fontWeight: "500", color: t.text },
    noTripText: {
      fontSize: 13,
      color: t.textSecondary,
      textAlign: "center",
      paddingVertical: 12,
    },
    detailMetaRow: {
      flexDirection: "row",
      paddingHorizontal: 20,
      gap: 10,
      marginTop: 10,
    },
    detailMetaBox: {
      flex: 1,
      backgroundColor: t.bgSecondary,
      borderRadius: 10,
      padding: 12,
      alignItems: "center",
    },
    detailMetaValue: { fontSize: 16, fontWeight: "800", color: t.text },
    detailMetaLabel: {
      fontSize: 10,
      fontWeight: "600",
      color: t.textSecondary,
      marginTop: 3,
    },
    closeBtn: {
      position: "absolute",
      top: 12,
      right: 16,
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: t.bgTertiary,
      alignItems: "center",
      justifyContent: "center",
    },
  });
}

// ─── Avatar colour ────────────────────────────────────────────────────────────
const AVATAR_COLORS = ["#1A2A3A", "#2A1A3A", "#1A3A2A", "#3A2A1A", "#1A1A3A"];
function avatarColor(name: string) {
  return AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length];
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function TrackingScreen() {
  const { width, height } = useWindowDimensions();
  const isMobile = width < 768;
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const router = useRouter();

  const riders = useQuery(api.riders.listAll) ?? [];
  const allTrips = useQuery(api.trips.listAll) ?? [];
  const mapRef = useRef<any>(null);

  const [showList, setShowList] = useState(false);
  const [selectedRider, setSelectedRider] = useState<(typeof riders)[0] | null>(
    null,
  );
  const activeRiders = riders.filter((r) => r.isActive);
  const locatedRiders = activeRiders.filter(
    (r) => r.currentLatitude && r.currentLongitude,
  );

  // Uncontrolled camera: set once, then move imperatively (never pass `region`,
  // which would fight the camera and snap on every GPS update).
  const initialRegion = {
    latitude: locatedRiders[0]?.currentLatitude ?? 6.5244,
    longitude: locatedRiders[0]?.currentLongitude ?? 3.3792,
    latitudeDelta: 0.08,
    longitudeDelta: 0.08,
  };

  function fitAll() {
    if (!mapRef.current || locatedRiders.length === 0) return;
    mapRef.current.fitToCoordinates(
      locatedRiders.map((r) => ({ latitude: r.currentLatitude!, longitude: r.currentLongitude! })),
      { edgePadding: { top: 140, right: 60, bottom: 220, left: 60 }, animated: true },
    );
  }

  async function zoom(by: number) {
    const cam = await mapRef.current?.getCamera?.();
    if (!cam) return;
    cam.zoom = (cam.zoom ?? 14) + by;
    mapRef.current.animateCamera(cam, { duration: 250 });
  }

  // Fit all riders into view once when they first appear — markers then glide
  // to new positions on their own, so the camera doesn't yank around.
  const didFit = useRef(false);
  useEffect(() => {
    if (didFit.current || locatedRiders.length === 0) return;
    didFit.current = true;
    setTimeout(fitAll, 500);
  }, [locatedRiders.length]);

  function getActiveTrip(riderId: string) {
    return allTrips.find(
      (t: Record<string, unknown>) =>
        t.assignedRiderId === riderId &&
        ["assigned", "picked_up", "in_transit"].includes(t.status as string),
    ) as Record<string, unknown> | undefined;
  }

  // Header top offset (below the map header)
  const HEADER_H = 100;
  const SIDE_PAD = 14;

  const mapContent = (
    <View style={styles.mapContainer}>
      {/* Full-screen map */}
      {Platform.OS !== "web" && MapView ? (
        <MapView
          ref={mapRef}
          style={styles.map}
          initialRegion={initialRegion}
          customMapStyle={VELO_MAP_STYLE}
          mapPadding={{ top: 0, right: 0, bottom: 28, left: 8 }}
          onPress={() => {
            setSelectedRider(null);
            setShowList(false);
          }}
        >
          {/* Route line to dropoff for each busy rider (if trip coords available) */}
          {Polyline &&
            locatedRiders
              .filter((r) => r.status === "busy")
              .map((rider) => {
                const trip = getActiveTrip(rider._id) as
                  | Record<string, unknown>
                  | undefined;
                const dLat = trip?.dropoffLat as number | undefined;
                const dLng = trip?.dropoffLng as number | undefined;
                if (!dLat || !dLng) return null;
                return (
                  <Polyline
                    key={`route-${rider._id}`}
                    coordinates={[
                      {
                        latitude: rider.currentLatitude!,
                        longitude: rider.currentLongitude!,
                      },
                      { latitude: dLat, longitude: dLng },
                    ]}
                    strokeColor="rgba(255,255,255,0.6)"
                    strokeWidth={2}
                    lineDashPattern={[8, 4]}
                  />
                );
              })}
          {locatedRiders.map((rider) => (
            <SmoothMarker
              key={rider._id}
              latitude={rider.currentLatitude!}
              longitude={rider.currentLongitude!}
              onPress={() => {
                setSelectedRider(rider);
                setShowList(false);
              }}
            >
              <View style={styles.riderMarker}>
                <Ionicons name="bicycle" size={20} color="#FFFFFF" />
              </View>
            </SmoothMarker>
          ))}
        </MapView>
      ) : (
        <View style={styles.mapPlaceholder}>
          <Ionicons
            name="map-outline"
            size={48}
            color="rgba(255,255,255,0.2)"
          />
          <Text
            style={{
              color: "rgba(255,255,255,0.4)",
              fontSize: 13,
              marginTop: 8,
            }}
          >
            {locatedRiders.length} rider{locatedRiders.length !== 1 ? "s" : ""}{" "}
            active
          </Text>
        </View>
      )}

      {/* Top header overlay */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Ionicons name="bus-outline" size={20} color="#FFFFFF" />
          <Text style={styles.headerBrand}>VELO</Text>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity
            onPress={() => router.push("/(owner)/notifications")}
          >
            <Ionicons name="notifications-outline" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Filter / list button (left) */}
      <TouchableOpacity
        style={[styles.filterBtn, { top: HEADER_H }]}
        onPress={() => {
          setShowList(!showList);
          setSelectedRider(null);
        }}
      >
        <Ionicons
          name={showList ? "close-outline" : "list-outline"}
          size={22}
          color="#FFFFFF"
        />
      </TouchableOpacity>

      {/* Zoom controls (right) */}
      <View style={[styles.zoomControls, { top: HEADER_H }]}>
        <TouchableOpacity style={styles.zoomBtn} onPress={() => zoom(1)}>
          <Text style={styles.zoomBtnText}>+</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.zoomBtn} onPress={() => zoom(-1)}>
          <Text style={styles.zoomBtnText}>−</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.zoomBtn} onPress={fitAll}>
          <Ionicons name="locate-outline" size={18} color="#000000" />
        </TouchableOpacity>
      </View>

      {/* Rider list panel (slides in from left) */}
      {showList && (
        <View style={styles.listPanel}>
          <View style={styles.listPanelHeader}>
            <Text style={styles.listPanelTitle}>
              {activeRiders.length} Active Rider
              {activeRiders.length !== 1 ? "s" : ""}
            </Text>
            <TouchableOpacity onPress={() => setShowList(false)}>
              <Ionicons name="close" size={20} color={t.text} />
            </TouchableOpacity>
          </View>
          <ScrollView>
            {activeRiders.map((rider) => {
              const sc = riderStatus(rider.status);
              const initials = rider.name
                .split(" ")
                .map((n) => n[0])
                .join("")
                .toUpperCase()
                .slice(0, 2);
              return (
                <TouchableOpacity
                  key={rider._id}
                  style={styles.listPanelItem}
                  onPress={() => {
                    setSelectedRider(rider);
                    setShowList(false);
                  }}
                >
                  <View
                    style={[
                      styles.listPanelAvatar,
                      { backgroundColor: avatarColor(rider.name) },
                    ]}
                  >
                    <Text style={styles.listPanelAvatarText}>{initials}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.listPanelName}>{rider.name}</Text>
                    <Text style={styles.listPanelSub}>
                      {rider.vehicleType} · {rider.licensePlate}
                    </Text>
                  </View>
                  <View
                    style={[styles.statusDot, { backgroundColor: sc.color }]}
                  />
                </TouchableOpacity>
              );
            })}
            {activeRiders.length === 0 && (
              <View style={{ padding: 24, alignItems: "center" }}>
                <Text style={{ color: t.textSecondary, fontSize: 13 }}>
                  No active riders
                </Text>
              </View>
            )}
          </ScrollView>
        </View>
      )}

      {/* Rider detail bottom sheet */}
      {selectedRider && (
        <RiderDetailSheet
          rider={selectedRider}
          activeTrip={getActiveTrip(selectedRider._id)}
          styles={styles}
          t={t}
          onClose={() => setSelectedRider(null)}
        />
      )}
    </View>
  );

  if (!isMobile) {
    return (
      <View style={styles.wrapperDesktop}>
        <OwnerSidebar active="tracking" />
        {mapContent}
      </View>
    );
  }

  return <View style={styles.root}>{mapContent}</View>;
}

// ─── Rider detail bottom sheet ────────────────────────────────────────────────
function RiderDetailSheet({
  rider,
  activeTrip,
  styles,
  t,
  onClose,
}: {
  rider: Record<string, unknown>;
  activeTrip: Record<string, unknown> | undefined;
  styles: ReturnType<typeof createStyles>;
  t: Theme;
  onClose: () => void;
}) {
  const sc = riderStatus(rider.status as string);
  const badge = { bg: sc.color + "22", text: sc.color };
  const initials = (rider.name as string)
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <View style={styles.detailSheet}>
      <View style={styles.detailHandle} />
      <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
        <Ionicons name="close" size={16} color={t.text} />
      </TouchableOpacity>

      {/* Rider identity */}
      <View style={styles.detailHeader}>
        <View
          style={[
            styles.detailAvatar,
            { backgroundColor: avatarColor(rider.name as string) },
          ]}
        >
          <Text style={styles.detailAvatarText}>{initials}</Text>
        </View>
        <View>
          <Text style={styles.detailName}>{rider.name as string}</Text>
          <Text style={styles.detailSub}>
            {(rider.vehicleType as string).charAt(0).toUpperCase() +
              (rider.vehicleType as string).slice(1)}{" "}
            · {rider.licensePlate as string}
          </Text>
          <View style={[styles.detailBadge, { backgroundColor: badge.bg }]}>
            <Text style={[styles.detailBadgeText, { color: badge.text }]}>
              {sc.label}
            </Text>
          </View>
        </View>
      </View>

      {/* Stats */}
      <View style={styles.detailMetaRow}>
        <View style={styles.detailMetaBox}>
          <Text style={styles.detailMetaValue}>
            ★ {(rider.rating as number).toFixed(1)}
          </Text>
          <Text style={styles.detailMetaLabel}>RATING</Text>
        </View>
        <View style={styles.detailMetaBox}>
          <Text style={styles.detailMetaValue}>
            {rider.totalDeliveries as number}
          </Text>
          <Text style={styles.detailMetaLabel}>DELIVERIES</Text>
        </View>
        {rider.currentLatitude ? (
          <View style={styles.detailMetaBox}>
            <Text style={styles.detailMetaValue}>LIVE</Text>
            <Text style={styles.detailMetaLabel}>GPS</Text>
          </View>
        ) : (
          <View style={styles.detailMetaBox}>
            <Text style={styles.detailMetaValue}>—</Text>
            <Text style={styles.detailMetaLabel}>GPS</Text>
          </View>
        )}
      </View>

      <View style={[styles.detailDivider, { marginTop: 14 }]} />

      {/* Active trip */}
      <View style={styles.detailSection}>
        {activeTrip ? (
          <>
            <View style={styles.detailRow}>
              <Ionicons
                name="ellipse"
                size={10}
                color="#22C55E"
                style={{ marginTop: 1 }}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.detailRowLabel}>PICKUP</Text>
                <Text style={styles.detailRowValue} numberOfLines={1}>
                  {activeTrip.pickupAddress as string}
                </Text>
              </View>
            </View>
            <View style={styles.detailRow}>
              <Ionicons
                name="ellipse"
                size={10}
                color="#DC2626"
                style={{ marginTop: 1 }}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.detailRowLabel}>
                  DROPOFF · {activeTrip.customerName as string}
                </Text>
                <Text style={styles.detailRowValue} numberOfLines={1}>
                  {activeTrip.dropoffAddress as string}
                </Text>
              </View>
            </View>
          </>
        ) : (
          <Text style={styles.noTripText}>No active delivery</Text>
        )}
      </View>
    </View>
  );
}
