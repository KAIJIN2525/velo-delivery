import React, { useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  Linking,
} from "react-native";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, type Theme } from "../../lib/theme";

function createStyles(t: Theme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bg },
    header: {
      backgroundColor: "#000000",
      paddingHorizontal: 20,
      paddingTop: 52,
      paddingBottom: 20,
    },
    title: { color: "#FFFFFF", fontSize: 20, fontWeight: "700" },
    subtitle: { color: "rgba(255,255,255,0.5)", fontSize: 12, marginTop: 4 },
    mapPlaceholder: {
      flex: 1,
      backgroundColor: t.bgTertiary,
      margin: 16,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: t.border,
      gap: 8,
    },
    mapText: { fontSize: 15, fontWeight: "700", color: t.text },
    mapSub: { fontSize: 13, color: t.textSecondary },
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
    routeBtnLabel: { fontSize: 10, fontWeight: "800", color: t.textSecondary, letterSpacing: 0.5 },
    routeBtnAddr: { fontSize: 14, color: t.text, fontWeight: "600", marginTop: 2 },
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

  function openNav(address: string) {
    const enc = encodeURIComponent(address);
    const url = Platform.OS === "ios"
      ? `maps://maps.apple.com/?daddr=${enc}`
      : `https://maps.google.com/?daddr=${enc}`;
    Linking.openURL(url);
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Route Map</Text>
        {rider?.currentLatitude && (
          <Text style={styles.subtitle}>
            {rider.currentLatitude.toFixed(4)}, {rider.currentLongitude?.toFixed(4)}
          </Text>
        )}
      </View>

      <View style={styles.mapPlaceholder}>
        <Ionicons name="map-outline" size={48} color={t.textTertiary} />
        <Text style={styles.mapText}>Your Route</Text>
        <Text style={styles.mapSub}>Opens native map for turn-by-turn</Text>
      </View>

      {activeTrip ? (
        <View style={styles.tripInfo}>
          <TouchableOpacity style={styles.routeBtn} onPress={() => openNav(activeTrip.pickupAddress)}>
            <View style={[styles.routeBtnDot, { backgroundColor: t.success }]} />
            <View style={styles.routeContent}>
              <Text style={styles.routeBtnLabel}>PICKUP</Text>
              <Text style={styles.routeBtnAddr} numberOfLines={1}>{activeTrip.pickupAddress}</Text>
            </View>
            <View style={styles.routeBtnNav}>
              <Ionicons name="navigate-outline" size={13} color={t.bg} />
              <Text style={styles.routeBtnNavText}>Go</Text>
            </View>
          </TouchableOpacity>
          <TouchableOpacity style={styles.routeBtn} onPress={() => openNav(activeTrip.dropoffAddress)}>
            <View style={[styles.routeBtnDot, { backgroundColor: t.danger }]} />
            <View style={styles.routeContent}>
              <Text style={styles.routeBtnLabel}>DROPOFF</Text>
              <Text style={styles.routeBtnAddr} numberOfLines={1}>{activeTrip.dropoffAddress}</Text>
            </View>
            <View style={styles.routeBtnNav}>
              <Ionicons name="navigate-outline" size={13} color={t.bg} />
              <Text style={styles.routeBtnNavText}>Go</Text>
            </View>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.noTrip}>
          <Ionicons name="car-outline" size={28} color={t.textTertiary} />
          <Text style={styles.noTripText}>No active trip. Accept a dispatch to see your route.</Text>
        </View>
      )}
    </View>
  );
}
