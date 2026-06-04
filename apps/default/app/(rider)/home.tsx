import React, { useEffect, useRef, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Animated,
  Platform,
  Linking,
} from "react-native";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import * as Location from "expo-location";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, statusBadge, type Theme } from "../../lib/theme";

function createStyles(t: Theme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bgSecondary },
    loading: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: t.bg },
    header: {
      backgroundColor: "#000000",
      paddingHorizontal: 20,
      paddingTop: 52,
      paddingBottom: 20,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    greeting: { color: "#FFFFFF", fontSize: 20, fontWeight: "700" },
    subGreeting: { color: "rgba(255,255,255,0.5)", fontSize: 13, marginTop: 2 },
    toggleBtn: {
      borderRadius: 100,
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderWidth: 1.5,
      borderColor: "rgba(255,255,255,0.25)",
    },
    toggleBtnAvailable: { backgroundColor: t.success, borderColor: t.success },
    toggleBtnText: { color: "rgba(255,255,255,0.55)", fontSize: 13, fontWeight: "600" },
    toggleBtnTextActive: { color: "#FFFFFF", fontWeight: "700" },
    statsStrip: {
      flexDirection: "row",
      backgroundColor: t.surface,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
    },
    statItem: { flex: 1, alignItems: "center", paddingVertical: 14 },
    statValue: { fontSize: 18, fontWeight: "800", color: t.text },
    statLabel: { fontSize: 11, color: t.textSecondary, marginTop: 2, fontWeight: "500" },
    statDivider: { width: 1, backgroundColor: t.border, marginVertical: 10 },
    // Waiting card
    waitingCard: {
      backgroundColor: t.surface,
      margin: 16,
      borderRadius: 20,
      padding: 40,
      alignItems: "center",
      borderWidth: 1,
      borderColor: t.border,
    },
    waitingTitle: { fontSize: 17, fontWeight: "700", color: t.text, marginBottom: 6, marginTop: 16 },
    waitingSubtitle: { fontSize: 14, color: t.textSecondary },
    // NEW DISPATCH card (pending — awaiting rider acceptance)
    newDispatchCard: {
      backgroundColor: t.surface,
      margin: 16,
      borderRadius: 20,
      overflow: "hidden",
      borderWidth: 2,
      borderColor: t.accent,
    },
    newDispatchBanner: {
      backgroundColor: t.accent,
      paddingHorizontal: 16,
      paddingVertical: 10,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    newDispatchBannerText: { color: "#FFFFFF", fontWeight: "800", fontSize: 13, letterSpacing: 0.3 },
    // Active trip card (assigned / picked_up / in_transit)
    tripCard: {
      backgroundColor: t.surface,
      margin: 16,
      borderRadius: 20,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: t.border,
    },
    tripCardHeader: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
      gap: 8,
    },
    tripStatusDot: { width: 8, height: 8, borderRadius: 4 },
    tripStatusText: { fontSize: 11, fontWeight: "800", letterSpacing: 0.6 },
    tripBody: { padding: 16 },
    addrBlock: { marginBottom: 14 },
    addrRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
    addrDotGreen: { width: 10, height: 10, borderRadius: 5, backgroundColor: "#16A34A", marginTop: 4 },
    addrDotRed: { width: 10, height: 10, borderRadius: 5, backgroundColor: "#DC2626", marginTop: 4 },
    addrConnector: { width: 2, height: 16, backgroundColor: t.border, marginLeft: 19, marginVertical: 3 },
    addrLabel: { fontSize: 10, fontWeight: "800", color: t.textSecondary, letterSpacing: 0.5 },
    addrText: { fontSize: 13, color: t.text, fontWeight: "500", marginTop: 2 },
    navBtn: {
      backgroundColor: t.bgTertiary,
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderWidth: 1,
      borderColor: t.border,
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    navBtnText: { color: t.text, fontSize: 11, fontWeight: "700" },
    infoRow: {
      flexDirection: "row",
      backgroundColor: t.bgSecondary,
      borderRadius: 10,
      padding: 12,
      marginBottom: 10,
      borderWidth: 1,
      borderColor: t.border,
      gap: 8,
      alignItems: "flex-start",
    },
    infoLabel: { fontSize: 11, color: t.textSecondary, marginBottom: 2 },
    infoValue: { fontSize: 13, fontWeight: "600", color: t.text },
    notesBox: {
      backgroundColor: t.bgTertiary,
      borderRadius: 10,
      padding: 12,
      marginBottom: 10,
      flexDirection: "row",
      gap: 8,
    },
    notesText: { fontSize: 13, color: t.textSecondary, flex: 1, lineHeight: 18 },
    // Photo preview
    photoPreviewRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      backgroundColor: t.successLight,
      borderRadius: 10,
      padding: 12,
      marginBottom: 10,
    },
    photoPreviewText: { fontSize: 13, color: t.success, fontWeight: "600", flex: 1 },
    photoRemoveBtn: { padding: 4 },
    actionSection: { padding: 16, paddingTop: 0, gap: 10 },
    actionBtn: {
      borderRadius: 14,
      paddingVertical: 15,
      alignItems: "center",
      flexDirection: "row",
      justifyContent: "center",
      gap: 8,
    },
    actionBtnAccept: { backgroundColor: t.text },
    actionBtnGreen: { backgroundColor: t.success },
    actionBtnOutline: {
      backgroundColor: "transparent",
      borderWidth: 1.5,
      borderColor: t.border,
    },
    actionBtnDanger: {
      backgroundColor: t.dangerLight,
    },
    actionBtnWhiteText: { color: "#FFFFFF", fontWeight: "700", fontSize: 15 },
    actionBtnText: { color: t.text, fontWeight: "600", fontSize: 15 },
    actionBtnDangerText: { color: t.danger, fontWeight: "600", fontSize: 15 },
    photoRow: { flexDirection: "row", gap: 10 },
    // Notifications panel
    notifPanel: {
      margin: 16,
      backgroundColor: t.surface,
      borderRadius: 14,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: t.border,
    },
    notifHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      padding: 14,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
    },
    notifTitle: { fontSize: 13, fontWeight: "700", color: t.text },
    notifClear: { fontSize: 12, color: t.textSecondary },
    notifItem: { padding: 14, borderBottomWidth: 1, borderBottomColor: t.border, flexDirection: "row", gap: 10, alignItems: "flex-start" },
    notifDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: t.accent, marginTop: 4 },
    notifMsg: { fontSize: 13, color: t.text, flex: 1, lineHeight: 18 },
    notifTime: { fontSize: 11, color: t.textTertiary, marginTop: 2 },
  });
}

export default function RiderHome() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);

  const rider = useQuery(api.riders.getMyRider);
  const activeTrip = useQuery(api.trips.getMyActiveRiderTrip);
  const allTrips = useQuery(api.trips.listMyRiderTrips) ?? [];
  const updateStatus = useMutation(api.trips.updateStatus);
  const updateLocation = useMutation(api.riders.updateLocation);
  const setRiderStatus = useMutation(api.riders.updateStatus);
  const generateUploadUrl = useMutation(api.storage.generateUploadUrl);
  const saveDeliveryPhoto = useMutation(api.trips.saveDeliveryPhoto);

  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!activeTrip) {
      const anim = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.04, duration: 1200, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 1200, useNativeDriver: true }),
        ])
      );
      anim.start();
      return () => anim.stop();
    }
  }, [activeTrip]);

  useEffect(() => {
    if (Platform.OS === "web") return;
    let subscription: Location.LocationSubscription | null = null;

    async function startTracking() {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;

      // Send initial position immediately
      const loc = await Location.getCurrentPositionAsync({});
      updateLocation({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });

      // Then watch for updates every 7 seconds while moving
      subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 7000,   // every 7 seconds
          distanceInterval: 10, // or whenever moved 10 metres, whichever comes first
        },
        (position) => {
          updateLocation({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          });
        }
      );
    }

    startTracking();
    return () => { subscription?.remove(); };
  }, []);

  async function handleTripAction(action: string) {
    if (!activeTrip) return;
    try {
      if (action === "accept") {
        await updateStatus({ tripId: activeTrip._id, status: "assigned" });
      } else if (action === "arrived") {
        await updateStatus({ tripId: activeTrip._id, status: "picked_up" });
      } else if (action === "start") {
        await updateStatus({ tripId: activeTrip._id, status: "in_transit" });
      } else if (action === "deliver") {
        await updateStatus({ tripId: activeTrip._id, status: "delivered" });
        setPhotoUri(null);
      } else if (action === "decline") {
        Alert.alert("Decline Trip", "Are you sure you want to decline this trip?", [
          { text: "Keep", style: "cancel" },
          {
            text: "Decline",
            style: "destructive",
            onPress: () => { void updateStatus({ tripId: activeTrip._id, status: "cancelled" }); },
          },
        ]);
      }
    } catch {
      Alert.alert("Error", "Failed to update trip status");
    }
  }

  async function handleTakePhoto() {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Camera Permission", "Camera access is needed to take a delivery photo.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      quality: 0.7,
      allowsEditing: false,
    });
    if (!result.canceled && result.assets[0]) {
      setPhotoUri(result.assets[0].uri);
    }
  }

  async function handleDeliverWithPhoto() {
    if (!activeTrip) return;
    setUploading(true);
    try {
      if (photoUri) {
        const uploadUrl = await generateUploadUrl();
        const imageResponse = await fetch(photoUri);
        const blob = await imageResponse.blob();
        const uploadResponse = await fetch(uploadUrl, {
          method: "POST",
          headers: { "Content-Type": "image/jpeg" },
          body: blob,
        });
        const { storageId } = await uploadResponse.json() as { storageId: string };
        await saveDeliveryPhoto({ tripId: activeTrip._id, storageId: storageId as any });
      }
      await updateStatus({ tripId: activeTrip._id, status: "delivered" });
      setPhotoUri(null);
    } catch {
      Alert.alert("Error", "Failed to complete delivery. Try again.");
    } finally {
      setUploading(false);
    }
  }

  function openMaps(address: string) {
    const encoded = encodeURIComponent(address);
    const url = Platform.OS === "ios"
      ? `maps://maps.apple.com/?daddr=${encoded}`
      : `https://maps.google.com/?daddr=${encoded}`;
    void Linking.openURL(url);
  }

  if (rider === undefined) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={t.text} />
      </View>
    );
  }

  const todayTrips = allTrips.filter(
    (trip: Record<string, unknown>) => (trip._creationTime as number) >= new Date().setHours(0, 0, 0, 0)
  );
  const isAvailable = rider?.status === "available";

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 100 }}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Hey, {rider?.name?.split(" ")[0] ?? "Rider"}</Text>
          <Text style={styles.subGreeting}>{rider?.vehicleType} · {rider?.licensePlate}</Text>
        </View>
        <TouchableOpacity
          style={[styles.toggleBtn, isAvailable && styles.toggleBtnAvailable]}
          onPress={() => setRiderStatus({ status: isAvailable ? "offline" : "available" })}
        >
          <Text style={[styles.toggleBtnText, isAvailable && styles.toggleBtnTextActive]}>
            {rider?.status === "available" ? "Available" : rider?.status === "busy" ? "On Trip" : "Offline"}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Stats strip */}
      <View style={styles.statsStrip}>
        {[
          { value: String(rider?.totalDeliveries ?? 0), label: "Total" },
          { value: String(todayTrips.filter((t: Record<string, unknown>) => t.status === "delivered").length), label: "Today" },
          { value: `★ ${rider?.rating?.toFixed(1) ?? "5.0"}`, label: "Rating" },
        ].map((s, i, arr) => (
          <React.Fragment key={s.label}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{s.value}</Text>
              <Text style={styles.statLabel}>{s.label}</Text>
            </View>
            {i < arr.length - 1 && <View style={styles.statDivider} />}
          </React.Fragment>
        ))}
      </View>

      {/* Main card */}
      {!activeTrip ? (
        <Animated.View style={[styles.waitingCard, { transform: [{ scale: pulseAnim }] }]}>
          <Ionicons name="time-outline" size={48} color={t.textTertiary} />
          <Text style={styles.waitingTitle}>Waiting for Dispatch</Text>
          <Text style={styles.waitingSubtitle}>Stay online to receive trips</Text>
        </Animated.View>
      ) : activeTrip.status === "pending" ? (
        /* ─── NEW DISPATCH — Awaiting acceptance ─── */
        <NewDispatchCard
          trip={activeTrip}
          t={t}
          styles={styles}
          onAccept={() => handleTripAction("accept")}
          onDecline={() => handleTripAction("decline")}
          onNavigate={openMaps}
        />
      ) : (
        /* ─── ACTIVE TRIP ─── */
        <View style={styles.tripCard}>
          {(() => {
            const badge = statusBadge(activeTrip.status, t);
            return (
              <View style={styles.tripCardHeader}>
                <View style={[styles.tripStatusDot, { backgroundColor: badge.text }]} />
                <Text style={[styles.tripStatusText, { color: badge.text }]}>
                  {activeTrip.status.replace("_", " ").toUpperCase()}
                </Text>
              </View>
            );
          })()}
          <View style={styles.tripBody}>
            {/* Addresses */}
            <View style={styles.addrBlock}>
              <View style={styles.addrRow}>
                <View style={styles.addrDotGreen} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.addrLabel}>PICKUP</Text>
                  <Text style={styles.addrText}>{activeTrip.pickupAddress}</Text>
                </View>
                <TouchableOpacity style={styles.navBtn} onPress={() => openMaps(activeTrip.pickupAddress)}>
                  <Ionicons name="navigate-outline" size={11} color={t.text} />
                  <Text style={styles.navBtnText}>Nav</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.addrConnector} />
              <View style={styles.addrRow}>
                <View style={styles.addrDotRed} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.addrLabel}>DROPOFF</Text>
                  <Text style={styles.addrText}>{activeTrip.dropoffAddress}</Text>
                </View>
                <TouchableOpacity style={styles.navBtn} onPress={() => openMaps(activeTrip.dropoffAddress)}>
                  <Ionicons name="navigate-outline" size={11} color={t.text} />
                  <Text style={styles.navBtnText}>Nav</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Customer */}
            <View style={styles.infoRow}>
              <Ionicons name="person-outline" size={16} color={t.textSecondary} />
              <View>
                <Text style={styles.infoLabel}>Customer</Text>
                <Text style={styles.infoValue}>{activeTrip.customerName}</Text>
              </View>
            </View>

            {/* Notes */}
            {activeTrip.notesToRider && (
              <View style={styles.notesBox}>
                <Ionicons name="document-text-outline" size={15} color={t.textSecondary} />
                <Text style={styles.notesText}>{activeTrip.notesToRider}</Text>
              </View>
            )}

            {/* Photo preview (when taken) */}
            {photoUri && (
              <View style={styles.photoPreviewRow}>
                <Ionicons name="camera" size={16} color={t.success} />
                <Text style={styles.photoPreviewText}>Delivery photo ready</Text>
                <TouchableOpacity style={styles.photoRemoveBtn} onPress={() => setPhotoUri(null)}>
                  <Ionicons name="close-circle-outline" size={18} color={t.textSecondary} />
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Action buttons */}
          <View style={styles.actionSection}>
            {activeTrip.status === "assigned" && (
              <TouchableOpacity
                style={[styles.actionBtn, styles.actionBtnAccept]}
                onPress={() => handleTripAction("arrived")}
              >
                <Ionicons name="location-outline" size={18} color="#FFFFFF" />
                <Text style={styles.actionBtnWhiteText}>Arrived at Pickup</Text>
              </TouchableOpacity>
            )}

            {activeTrip.status === "picked_up" && (
              <TouchableOpacity
                style={[styles.actionBtn, styles.actionBtnAccept]}
                onPress={() => handleTripAction("start")}
              >
                <Ionicons name="car-outline" size={18} color="#FFFFFF" />
                <Text style={styles.actionBtnWhiteText}>Start Delivery</Text>
              </TouchableOpacity>
            )}

            {activeTrip.status === "in_transit" && (
              <>
                <View style={styles.photoRow}>
                  <TouchableOpacity
                    style={[styles.actionBtn, styles.actionBtnOutline, { flex: 1 }]}
                    onPress={handleTakePhoto}
                  >
                    <Ionicons name={photoUri ? "camera" : "camera-outline"} size={18} color={t.text} />
                    <Text style={styles.actionBtnText}>
                      {photoUri ? "Retake Photo" : "Take Photo"}
                    </Text>
                  </TouchableOpacity>
                </View>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.actionBtnGreen, (uploading) && { opacity: 0.6 }]}
                  onPress={handleDeliverWithPhoto}
                  disabled={uploading}
                >
                  {uploading ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <>
                      <Ionicons name="checkmark-circle-outline" size={18} color="#FFFFFF" />
                      <Text style={styles.actionBtnWhiteText}>
                        {photoUri ? "Deliver with Photo" : "Mark as Delivered"}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      )}

      {/* Notifications */}
      <NotificationsPanel t={t} styles={styles} />
    </ScrollView>
  );
}

function NewDispatchCard({
  trip,
  t,
  styles,
  onAccept,
  onDecline,
  onNavigate,
}: {
  trip: Record<string, unknown>;
  t: Theme;
  styles: ReturnType<typeof createStyles>;
  onAccept: () => void;
  onDecline: () => void;
  onNavigate: (addr: string) => void;
}) {
  return (
    <View style={styles.newDispatchCard}>
      <View style={styles.newDispatchBanner}>
        <Ionicons name="notifications" size={16} color="#FFFFFF" />
        <Text style={styles.newDispatchBannerText}>NEW DISPATCH — Awaiting Your Acceptance</Text>
      </View>
      <View style={styles.tripBody}>
        <View style={styles.addrBlock}>
          <View style={styles.addrRow}>
            <View style={styles.addrDotGreen} />
            <View style={{ flex: 1 }}>
              <Text style={styles.addrLabel}>PICKUP</Text>
              <Text style={styles.addrText}>{trip.pickupAddress as string}</Text>
            </View>
            <TouchableOpacity style={styles.navBtn} onPress={() => onNavigate(trip.pickupAddress as string)}>
              <Ionicons name="navigate-outline" size={11} color={t.text} />
              <Text style={styles.navBtnText}>Nav</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.addrConnector} />
          <View style={styles.addrRow}>
            <View style={styles.addrDotRed} />
            <View style={{ flex: 1 }}>
              <Text style={styles.addrLabel}>DROPOFF</Text>
              <Text style={styles.addrText}>{trip.dropoffAddress as string}</Text>
            </View>
            <TouchableOpacity style={styles.navBtn} onPress={() => onNavigate(trip.dropoffAddress as string)}>
              <Ionicons name="navigate-outline" size={11} color={t.text} />
              <Text style={styles.navBtnText}>Nav</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.infoRow}>
          <Ionicons name="person-outline" size={16} color={t.textSecondary} />
          <View>
            <Text style={styles.infoLabel}>Customer</Text>
            <Text style={styles.infoValue}>{trip.customerName as string}</Text>
          </View>
        </View>

        {!!(trip.notesToRider) && (
          <View style={styles.notesBox}>
            <Ionicons name="document-text-outline" size={15} color={t.textSecondary} />
            <Text style={styles.notesText}>{trip.notesToRider as string}</Text>
          </View>
        )}
      </View>

      <View style={styles.actionSection}>
        <TouchableOpacity style={[styles.actionBtn, styles.actionBtnAccept]} onPress={onAccept}>
          <Ionicons name="checkmark-circle-outline" size={18} color="#FFFFFF" />
          <Text style={styles.actionBtnWhiteText}>Accept Trip</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.actionBtn, styles.actionBtnDanger]} onPress={onDecline}>
          <Ionicons name="close-circle-outline" size={18} color={t.danger} />
          <Text style={styles.actionBtnDangerText}>Decline</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function NotificationsPanel({
  t,
  styles,
}: {
  t: Theme;
  styles: ReturnType<typeof createStyles>;
}) {
  const notifications = useQuery(api.notifications.listMine) ?? [];
  const markRead = useMutation(api.notifications.markAllRead);
  const unread = notifications.filter((n) => !n.isRead);
  if (unread.length === 0) return null;

  function timeAgo(ts: number) {
    const mins = Math.floor((Date.now() - ts) / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins}m ago`;
    return `${Math.floor(mins / 60)}h ago`;
  }

  return (
    <View style={styles.notifPanel}>
      <View style={styles.notifHeader}>
        <Text style={styles.notifTitle}>Notifications ({unread.length})</Text>
        <TouchableOpacity onPress={() => markRead({})}>
          <Text style={styles.notifClear}>Mark all read</Text>
        </TouchableOpacity>
      </View>
      {unread.slice(0, 5).map((n) => (
        <View key={n._id} style={styles.notifItem}>
          <View style={styles.notifDot} />
          <View style={{ flex: 1 }}>
            <Text style={styles.notifMsg}>{n.message}</Text>
            <Text style={styles.notifTime}>{timeAgo(n._creationTime)}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}
