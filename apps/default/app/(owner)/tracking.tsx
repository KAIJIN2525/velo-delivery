import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  useWindowDimensions,
  Platform,
} from "react-native";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Ionicons } from "@expo/vector-icons";
import OwnerSidebar from "../../components/OwnerSidebar";
import { useTheme, statusBadge, type Theme } from "../../lib/theme";

// react-native-maps only works on native (iOS/Android), not web
let MapView: React.ComponentType<{
  style?: object;
  initialRegion?: object;
  region?: object;
  children?: React.ReactNode;
}> | null = null;
let Marker: React.ComponentType<{
  coordinate: { latitude: number; longitude: number };
  title?: string;
  description?: string;
  pinColor?: string;
}> | null = null;

if (Platform.OS !== "web") {
  const maps = require("react-native-maps");
  MapView = maps.default;
  Marker = maps.Marker;
}

function createStyles(t: Theme) {
  return StyleSheet.create({
    wrapper: { flex: 1, flexDirection: "row", backgroundColor: t.bg },
    main: { flex: 1, backgroundColor: t.bgSecondary },
    header: {
      backgroundColor: t.bg,
      paddingHorizontal: 20,
      paddingTop: 52,
      paddingBottom: 16,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
    },
    pageTitle: { fontSize: 22, fontWeight: "800", color: t.text, letterSpacing: -0.5 },
    pageSubtitle: { fontSize: 13, color: t.textSecondary, marginTop: 2 },
    filterRow: { flexDirection: "row", gap: 6, marginTop: 4 },
    filterBtn: {
      borderRadius: 100,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surface,
    },
    filterBtnActive: { backgroundColor: t.text, borderColor: t.text },
    filterBtnText: { fontSize: 12, color: t.textSecondary, fontWeight: "500" },
    filterBtnTextActive: { color: t.bg, fontWeight: "700" },
    mapContainer: {
      height: 260,
      marginHorizontal: 16,
      marginTop: 16,
      borderRadius: 16,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: t.border,
    },
    mapPlaceholder: {
      height: 260,
      backgroundColor: t.bgTertiary,
      alignItems: "center",
      justifyContent: "center",
      marginHorizontal: 16,
      marginTop: 16,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: t.border,
      gap: 6,
    },
    mapText: { fontSize: 15, fontWeight: "600", color: t.text },
    mapSub: { fontSize: 13, color: t.textSecondary },
    riderCount: {
      position: "absolute",
      top: 12,
      right: 12,
      backgroundColor: t.text,
      borderRadius: 100,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    riderCountText: { fontSize: 12, fontWeight: "700", color: t.bg },
    list: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 24, gap: 10 },
    riderCard: {
      backgroundColor: t.surface,
      borderRadius: 14,
      padding: 16,
      borderWidth: 1,
      borderColor: t.border,
    },
    riderHeader: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 10 },
    avatar: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: t.bgTertiary,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarText: { fontWeight: "700", color: t.text, fontSize: 15 },
    riderName: { flex: 1, fontSize: 14, fontWeight: "700", color: t.text },
    riderVehicle: { fontSize: 12, color: t.textSecondary, marginTop: 2 },
    statusPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 100,
    },
    statusDot: { width: 6, height: 6, borderRadius: 3 },
    statusText: { fontSize: 11, fontWeight: "700" },
    locationRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: t.bgSecondary,
      borderRadius: 8,
      padding: 10,
    },
    locationText: { fontSize: 12, color: t.textSecondary },
    noLocation: { fontSize: 12, color: t.textTertiary, fontStyle: "italic" },
    emptyState: { alignItems: "center", paddingVertical: 48 },
    emptyText: { color: t.textTertiary, fontSize: 14, marginTop: 8 },
  });
}

function getMapRegion(riders: { currentLatitude?: number; currentLongitude?: number }[]) {
  const located = riders.filter((r) => r.currentLatitude && r.currentLongitude);
  if (located.length === 0) {
    return { latitude: 6.5244, longitude: 3.3792, latitudeDelta: 0.15, longitudeDelta: 0.15 }; // Default: Lagos
  }
  const lats = located.map((r) => r.currentLatitude!);
  const lngs = located.map((r) => r.currentLongitude!);
  const minLat = Math.min(...lats), maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs), maxLng = Math.max(...lngs);
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max(maxLat - minLat + 0.02, 0.05),
    longitudeDelta: Math.max(maxLng - minLng + 0.02, 0.05),
  };
}

const STATUS_MARKER_COLORS: Record<string, string> = {
  available: "#16A34A",
  busy: "#D97706",
  offline: "#9CA3AF",
};

export default function TrackingScreen() {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);

  const riders = useQuery(api.riders.listAll) ?? [];
  const [filterBusy, setFilterBusy] = useState(false);

  const displayRiders = filterBusy
    ? riders.filter((r) => r.status === "busy")
    : riders.filter((r) => r.isActive);

  const mapRegion = getMapRegion(displayRiders);
  const locatedRiders = displayRiders.filter((r) => r.currentLatitude && r.currentLongitude);

  const mapElement = Platform.OS !== "web" && MapView && Marker ? (
    <View style={styles.mapContainer}>
      <MapView style={{ flex: 1 }} initialRegion={mapRegion} region={mapRegion}>
        {locatedRiders.map((rider) => (
          <Marker
            key={rider._id}
            coordinate={{ latitude: rider.currentLatitude!, longitude: rider.currentLongitude! }}
            title={rider.name}
            description={`${rider.vehicleType} · ${rider.status}`}
            pinColor={STATUS_MARKER_COLORS[rider.status] ?? "#9CA3AF"}
          />
        ))}
      </MapView>
      <View style={styles.riderCount}>
        <Text style={styles.riderCountText}>{locatedRiders.length} online</Text>
      </View>
    </View>
  ) : (
    <View style={styles.mapPlaceholder}>
      <Ionicons name="map-outline" size={40} color={t.textTertiary} />
      <Text style={styles.mapText}>Live Map View</Text>
      <Text style={styles.mapSub}>{locatedRiders.length} riders broadcasting location</Text>
    </View>
  );

  const content = (
    <View style={styles.main}>
      <View style={styles.header}>
        <View>
          <Text style={styles.pageTitle}>Live Tracking</Text>
          <Text style={styles.pageSubtitle}>{riders.filter((r) => r.status !== "offline").length} riders online</Text>
        </View>
        <View style={styles.filterRow}>
          <TouchableOpacity
            style={[styles.filterBtn, !filterBusy && styles.filterBtnActive]}
            onPress={() => setFilterBusy(false)}
          >
            <Text style={[styles.filterBtnText, !filterBusy && styles.filterBtnTextActive]}>All Active</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterBtn, filterBusy && styles.filterBtnActive]}
            onPress={() => setFilterBusy(true)}
          >
            <Text style={[styles.filterBtnText, filterBusy && styles.filterBtnTextActive]}>Busy Only</Text>
          </TouchableOpacity>
        </View>
      </View>

      {mapElement}

      <ScrollView contentContainerStyle={styles.list}>
        {displayRiders.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="bicycle-outline" size={36} color={t.textTertiary} />
            <Text style={styles.emptyText}>No riders online</Text>
          </View>
        ) : (
          displayRiders.map((rider) => {
            const badge = statusBadge(rider.status, t);
            return (
              <View key={rider._id} style={styles.riderCard}>
                <View style={styles.riderHeader}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{rider.name.charAt(0).toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.riderName}>{rider.name}</Text>
                    <Text style={styles.riderVehicle}>{rider.vehicleType} · {rider.licensePlate}</Text>
                  </View>
                  <View style={[styles.statusPill, { backgroundColor: badge.bg }]}>
                    <View style={[styles.statusDot, { backgroundColor: badge.text }]} />
                    <Text style={[styles.statusText, { color: badge.text }]}>
                      {rider.status.toUpperCase()}
                    </Text>
                  </View>
                </View>
                {rider.currentLatitude && rider.currentLongitude ? (
                  <View style={styles.locationRow}>
                    <Ionicons name="location-outline" size={14} color={t.textSecondary} />
                    <Text style={styles.locationText}>
                      {rider.currentLatitude.toFixed(5)}, {rider.currentLongitude.toFixed(5)}
                    </Text>
                  </View>
                ) : (
                  <Text style={styles.noLocation}>Location not broadcasting</Text>
                )}
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );

  if (isMobile) return content;
  return (
    <View style={styles.wrapper}>
      <OwnerSidebar active="tracking" />
      {content}
    </View>
  );
}
