import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  useWindowDimensions,
  ActivityIndicator,
  Platform,
  Modal,
} from "react-native";
import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { Ionicons } from "@expo/vector-icons";
import OwnerSidebar from "../../components/OwnerSidebar";
import PlacesInput from "../../components/PlacesInput";
import { type RoutePoint } from "../../lib/googleMaps";
import { useTheme, statusBadge, type Theme } from "../../lib/theme";
import { useToast } from "../../lib/toast";
import { usePaywall } from "../../lib/plan";
import ModalOverlay from "../../components/ModalOverlay";
import { VELO_MAP_STYLE } from "../../lib/mapStyle";

// ─── react-native-maps (native only) ────────────────────────────────────────
let MapView: React.ComponentType<{ ref?: React.Ref<any>; style?: object; region?: object; initialRegion?: object; mapType?: string; customMapStyle?: object[]; children?: React.ReactNode }> | null = null;
let Marker: React.ComponentType<{ coordinate: { latitude: number; longitude: number }; title?: string; pinColor?: string; anchor?: { x: number; y: number }; tracksViewChanges?: boolean; children?: React.ReactNode }> | null = null;
let Polyline: React.ComponentType<{ coordinates: { latitude: number; longitude: number }[]; strokeColor?: string; strokeWidth?: number }> | null = null;

if (Platform.OS !== "web") {
  const maps = require("react-native-maps");
  MapView = maps.default;
  Marker = maps.Marker;
  Polyline = maps.Polyline;
}

const CARD_BG = "#F2EDE4";
const TRIP_ID = (id: string) => `#VL-${id.slice(-4).toUpperCase()}`;

function elapsed(ts: number) {
  const mins = Math.floor((Date.now() - ts) / 60000);
  return mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

function createStyles(t: Theme) {
  const isLight = t.bg === "#FFFFFF";
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: t.bgSecondary },
    wrapper: { flex: 1, flexDirection: "row" },
    main: { flex: 1, backgroundColor: t.bgSecondary },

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
    topBarLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
    topBarBrand: { color: "#FFFFFF", fontSize: 16, fontWeight: "900", letterSpacing: 1 },
    topBarMenu: {
      width: 36, height: 36, alignItems: "center", justifyContent: "center",
    },

    // Page title
    pageHeader: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 4, backgroundColor: t.bg },
    pageTitle: { fontSize: 28, fontWeight: "800", color: t.text, letterSpacing: -0.5 },
    pageSubtitle: { fontSize: 13, color: t.textSecondary, marginTop: 4, marginBottom: 16, lineHeight: 18 },

    // Order Details card
    orderCard: {
      marginHorizontal: 16,
      marginTop: 0,
      marginBottom: 14,
      backgroundColor: isLight ? CARD_BG : "#1A1A1A",
      borderRadius: 16,
      padding: 18,
      borderWidth: 1,
      borderColor: isLight ? "#E4DDD3" : "#2D2D2D",
    },
    orderCardHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginBottom: 18,
    },
    orderCardTitle: { fontSize: 16, fontWeight: "700", color: t.text },
    fieldLabel: {
      fontSize: 10, fontWeight: "800", color: t.textSecondary,
      letterSpacing: 0.8, marginBottom: 7,
    },
    fieldGroup: { marginBottom: 14 },
    inputRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      backgroundColor: t.bg,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 13,
      borderWidth: 1,
      borderColor: t.border,
    },
    inputText: { flex: 1, fontSize: 14, color: t.text },
    inputPlaceholder: { flex: 1, fontSize: 14, color: t.placeholder },

    // Rider dropdown
    riderPickerRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: t.bg,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 14,
      borderWidth: 1,
      borderColor: t.border,
    },
    riderPickerText: { fontSize: 14, color: t.text },
    riderPickerPlaceholder: { fontSize: 14, color: t.placeholder },
    dropdown: {
      backgroundColor: t.surface,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: t.border,
      marginTop: 4,
      overflow: "hidden" as const,
      maxHeight: 180,
    },
    dropdownItem: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
      gap: 10,
    },
    dropdownItemText: { fontSize: 14, color: t.text, fontWeight: "500" },
    dropdownItemSub: { fontSize: 12, color: t.textSecondary },

    // Dispatch button
    dispatchBtn: {
      backgroundColor: "#000000",
      borderRadius: 12,
      paddingVertical: 16,
      alignItems: "center",
      marginTop: 6,
    },
    dispatchBtnLoading: { opacity: 0.5 },
    dispatchBtnText: { color: "#FFFFFF", fontWeight: "800", fontSize: 14, letterSpacing: 1.2 },

    // Live map
    mapSection: {
      marginHorizontal: 16,
      marginBottom: 14,
      borderRadius: 16,
      overflow: "hidden",
      height: 220,
      backgroundColor: "#1a1a2e",
      position: "relative",
    },
    mapView: { flex: 1 },
    mapPlaceholder: {
      flex: 1, backgroundColor: "#1a1a2e",
      alignItems: "center", justifyContent: "center",
    },
    // Uber-style endpoint markers + on-route ETA bubble
    originMarker: {
      width: 22, height: 22, borderRadius: 11,
      backgroundColor: "rgba(37,99,235,0.25)",
      alignItems: "center", justifyContent: "center",
    },
    originDot: {
      width: 12, height: 12, borderRadius: 6,
      backgroundColor: "#2563EB", borderWidth: 2.5, borderColor: "#FFFFFF",
    },
    destMarker: {
      width: 30, height: 30, borderRadius: 15,
      backgroundColor: "#DC2626",
      alignItems: "center", justifyContent: "center",
      borderWidth: 2, borderColor: "#FFFFFF",
    },
    etaBubble: { alignItems: "center" },
    etaBubbleText: {
      backgroundColor: "#000000", color: "#FFFFFF",
      fontSize: 12, fontWeight: "800",
      paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8,
      overflow: "hidden",
    },
    etaBubbleTail: {
      width: 0, height: 0,
      borderLeftWidth: 5, borderRightWidth: 5, borderTopWidth: 6,
      borderLeftColor: "transparent", borderRightColor: "transparent",
      borderTopColor: "#000000", marginTop: -1,
    },
    mapTrackingPill: {
      position: "absolute", top: 12, left: 12, zIndex: 10,
      flexDirection: "row", alignItems: "center", gap: 6,
      backgroundColor: "#000000", borderRadius: 100,
      paddingHorizontal: 12, paddingVertical: 6,
    },
    mapTrackingDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#22C55E" },
    mapTrackingText: { color: "#FFFFFF", fontSize: 11, fontWeight: "700", letterSpacing: 0.5 },
    mapZoomControls: {
      position: "absolute", bottom: 12, right: 12, zIndex: 10,
      flexDirection: "column", gap: 1,
    },
    mapZoomBtn: {
      width: 36, height: 36, backgroundColor: "#FFFFFF",
      alignItems: "center", justifyContent: "center",
    },
    mapZoomBtnTop: { borderTopLeftRadius: 6, borderTopRightRadius: 6 },
    mapZoomBtnBottom: { borderBottomLeftRadius: 6, borderBottomRightRadius: 6 },
    mapZoomDivider: { height: 1, backgroundColor: "#E5E5E5", width: 36 },
    mapZoomText: { fontSize: 20, fontWeight: "400", color: "#000000", lineHeight: 24 },

    // Est stats
    statsRow: { flexDirection: "row", marginHorizontal: 16, gap: 10, marginBottom: 20 },
    statBox: {
      flex: 1,
      backgroundColor: t.surface,
      borderRadius: 12,
      padding: 14,
      borderWidth: 1,
      borderColor: t.border,
    },
    statBoxLabel: { fontSize: 10, fontWeight: "700", color: t.textSecondary, letterSpacing: 0.7, marginBottom: 6 },
    statBoxValue: { fontSize: 20, fontWeight: "800", color: t.text },

    // Active dispatches
    activeSection: { paddingHorizontal: 16, paddingBottom: 32 },
    activeSectionTitle: { fontSize: 20, fontWeight: "800", color: t.text, marginBottom: 12 },
    activeTable: {
      backgroundColor: t.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: t.border,
      overflow: "hidden",
    },
    tableHeader: {
      flexDirection: "row",
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
      backgroundColor: t.bgTertiary,
    },
    tableHeaderText: { fontSize: 10, fontWeight: "800", color: t.textSecondary, letterSpacing: 0.6 },
    colTripId: { width: 68 },
    colRider: { flex: 1 },
    colStatus: { width: 82 },
    colTime: { width: 50 },
    colAction: { width: 36 },
    tableRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 12,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
    },
    tableRowLast: { borderBottomWidth: 0 },
    tripIdText: { fontSize: 12, fontWeight: "700", color: t.text },
    riderCell: { flexDirection: "row", alignItems: "center", gap: 6 },
    riderAvatar: {
      width: 28, height: 28, borderRadius: 14,
      backgroundColor: t.bgTertiary,
      alignItems: "center", justifyContent: "center",
    },
    riderAvatarText: { fontSize: 10, fontWeight: "800", color: t.text },
    riderNameText: { fontSize: 12, color: t.text, fontWeight: "500" },
    statusChip: { borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3, alignSelf: "flex-start" },
    statusChipText: { fontSize: 10, fontWeight: "800" },
    timeText: { fontSize: 12, fontWeight: "600", color: t.text },
    actionDot: {
      width: 28, height: 28, borderRadius: 8,
      backgroundColor: t.bgTertiary,
      alignItems: "center", justifyContent: "center",
    },
    emptyTable: { padding: 24, alignItems: "center" },
    emptyTableText: { color: t.textTertiary, fontSize: 13 },

    // New customer modal
    newCustOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
    newCustCard: {
      backgroundColor: t.surface,
      borderTopLeftRadius: 24, borderTopRightRadius: 24,
      padding: 24,
      borderTopWidth: 1, borderLeftWidth: 1, borderRightWidth: 1, borderColor: t.border,
    },
    newCustHandle: {
      width: 40, height: 4, backgroundColor: t.border,
      borderRadius: 2, alignSelf: "center", marginBottom: 20,
    },
    newCustTitle: { fontSize: 20, fontWeight: "800", color: t.text, marginBottom: 6 },
    newCustSubtitle: { fontSize: 14, color: t.textSecondary, marginBottom: 20, lineHeight: 20 },
    newCustLabel: { fontSize: 11, fontWeight: "700", color: t.textSecondary, letterSpacing: 0.5, marginBottom: 8 },
    newCustInput: {
      borderWidth: 1, borderColor: t.border, borderRadius: 12,
      paddingHorizontal: 14, paddingVertical: 14,
      fontSize: 15, color: t.text, backgroundColor: t.bgSecondary, marginBottom: 16,
    },
    newCustPrimaryBtn: {
      backgroundColor: t.text, borderRadius: 12,
      paddingVertical: 15, alignItems: "center",
    },
    newCustPrimaryText: { color: t.bg, fontWeight: "700", fontSize: 15 },
    newCustCancelBtn: { alignItems: "center", paddingVertical: 14 },
    newCustCancelText: { color: t.textSecondary, fontWeight: "500", fontSize: 14 },
  });
}

function statusLabel(status: string): string {
  const map: Record<string, string> = {
    pending: "PENDING", assigned: "ASSIGNED", picked_up: "PICKED UP",
    in_transit: "EN ROUTE", delivered: "DELIVERED", cancelled: "DELAYED",
  };
  return map[status] ?? status.toUpperCase();
}

export default function NewTripScreen() {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const toast = useToast();
  const handlePaywall = usePaywall();

  const customers = useQuery(api.customers.listAll) ?? [];
  const availableRiders = useQuery(api.riders.listAvailable) ?? [];
  const activeTrips = useQuery(api.trips.listActive) ?? [];
  const allTrips = useQuery(api.trips.listAll) ?? [];
  const zones = (useQuery(api.deliveryZones.listMine) ?? []).filter((z) => z.isActive);
  const createTrip = useMutation(api.trips.createTrip);
  const createCustomer = useMutation(api.customers.createCustomer);
  const getRoute = useAction(api.maps.getRoute);
  const geocode = useAction(api.maps.geocode);

  const [customerSearch, setCustomerSearch] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState<Id<"customers"> | null>(null);
  // New-customer modal
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [newCustName, setNewCustName] = useState("");
  const [newCustPhone, setNewCustPhone] = useState("");
  const [creatingCustomer, setCreatingCustomer] = useState(false);
  const [pickupAddress, setPickupAddress] = useState("");
  const [pickupLat, setPickupLat]   = useState(0);
  const [pickupLng, setPickupLng]   = useState(0);
  const [dropoffAddress, setDropoffAddress] = useState("");
  const [dropoffLat, setDropoffLat] = useState(0);
  const [dropoffLng, setDropoffLng] = useState(0);
  const [routePoints, setRoutePoints] = useState<RoutePoint[]>([]);
  const [routeInfo, setRouteInfo] = useState<{ distanceKm: number; durationMinutes: number } | null>(null);
  const mapRef = useRef<any>(null);
  const [selectedRiderId, setSelectedRiderId] = useState<Id<"riders"> | null>(null);
  const [selectedZoneId, setSelectedZoneId] = useState<Id<"deliveryZones"> | null>(null);
  const [loading, setLoading] = useState(false);
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [showRiderDropdown, setShowRiderDropdown] = useState(false);
  const [showZoneDropdown, setShowZoneDropdown] = useState(false);

  const selectedCustomer = customers.find((c) => c._id === selectedCustomerId);
  const selectedRider = availableRiders.find((r) => r._id === selectedRiderId);
  const selectedZone = zones.find((z) => z._id === selectedZoneId);

  // Fallback geocoding: if an address is present but has no coordinates (typed
  // and not tapped from autocomplete, or auto-filled from a saved contact),
  // resolve it after a short pause so both ends get coords → route can draw.
  useEffect(() => {
    if (!pickupAddress.trim() || pickupLat !== 0) return;
    const id = setTimeout(async () => {
      const g = await geocode({ address: pickupAddress }).catch(() => null);
      if (g) { setPickupLat(g.lat); setPickupLng(g.lng); }
    }, 800);
    return () => clearTimeout(id);
  }, [pickupAddress, pickupLat]);

  useEffect(() => {
    if (!dropoffAddress.trim() || dropoffLat !== 0) return;
    const id = setTimeout(async () => {
      const g = await geocode({ address: dropoffAddress }).catch(() => null);
      if (g) { setDropoffLat(g.lat); setDropoffLng(g.lng); }
    }, 800);
    return () => clearTimeout(id);
  }, [dropoffAddress, dropoffLat]);

  // Fetch route preview (polyline + real distance/ETA) when both coords are set
  useEffect(() => {
    if (pickupLat && pickupLng && dropoffLat && dropoffLng) {
      getRoute({ originLat: pickupLat, originLng: pickupLng, destLat: dropoffLat, destLng: dropoffLng })
        .then((r) => {
          setRoutePoints(r?.points ?? []);
          setRouteInfo(r ? { distanceKm: r.distanceKm, durationMinutes: r.durationMinutes } : null);
        })
        .catch(() => { setRoutePoints([]); setRouteInfo(null); });
    } else {
      setRoutePoints([]);
      setRouteInfo(null);
    }
  }, [pickupLat, pickupLng, dropoffLat, dropoffLng]);

  // Zoom the preview to fit the whole route, Uber/Google-style
  useEffect(() => {
    if (!mapRef.current || routePoints.length < 2) return;
    mapRef.current.fitToCoordinates(routePoints, {
      edgePadding: { top: 50, right: 50, bottom: 50, left: 50 },
      animated: true,
    });
  }, [routePoints]);

  // Before both ends are set (no route yet), centre on whichever end is
  // resolved so the confirmed marker is visible. Camera moves imperatively —
  // the map stays uncontrolled so it never freezes (the route-fit takes over
  // once both ends exist).
  useEffect(() => {
    if (!mapRef.current) return;
    if (pickupLat !== 0 && dropoffLat !== 0) return; // fit effect handles both
    const p =
      pickupLat !== 0 ? { latitude: pickupLat, longitude: pickupLng }
      : dropoffLat !== 0 ? { latitude: dropoffLat, longitude: dropoffLng }
      : null;
    if (p) mapRef.current.animateCamera?.({ center: p }, { duration: 500 });
  }, [pickupLat, pickupLng, dropoffLat, dropoffLng]);

  const filteredCustomers = customerSearch
    ? customers.filter((c) => c.name.toLowerCase().includes(customerSearch.toLowerCase()))
    : customers;

  const recentTrips = [...allTrips]
    .sort((a: Record<string, unknown>, b: Record<string, unknown>) => (b._creationTime as number) - (a._creationTime as number))
    .slice(0, 5);

  function openNewCustomer() {
    setNewCustName(customerSearch.trim()); // prefill with whatever was typed
    setNewCustPhone("");
    setShowNewCustomer(true);
    setShowCustomerDropdown(false);
  }

  async function handleCreateCustomer() {
    if (!newCustName.trim()) { toast.error("Customer name is required."); return; }
    setCreatingCustomer(true);
    try {
      const id = await createCustomer({
        name: newCustName.trim(),
        phone: newCustPhone.trim() || undefined,
      });
      setSelectedCustomerId(id);
      setCustomerSearch("");
      setShowNewCustomer(false);
      toast.success(`${newCustName.trim()} added as a customer.`);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to add customer.");
    } finally {
      setCreatingCustomer(false);
    }
  }

  async function handleDispatch() {
    if (!selectedCustomerId) { toast.error("Please select a customer."); return; }
    if (!pickupAddress.trim()) { toast.error("Please enter a pickup address."); return; }
    if (!dropoffAddress.trim()) { toast.error("Please enter a dropoff address."); return; }
    setLoading(true);
    try {
      await createTrip({
        customerId: selectedCustomerId,
        pickupAddress: pickupAddress.trim(),
        pickupLat, pickupLng,
        dropoffAddress: dropoffAddress.trim(),
        dropoffLat, dropoffLng,
        assignedRiderId: selectedRiderId ?? undefined,
        deliveryZoneId: selectedZoneId ?? undefined,
        riderFee: selectedZone?.fee,
        distanceKm: routeInfo?.distanceKm,
        estimatedDurationMinutes: routeInfo?.durationMinutes,
      });
      toast.success(
        selectedRiderId
          ? "Trip dispatched! Rider notified to accept."
          : "Trip created! Assign a rider from Active Trips."
      );
      // Reset the form
      setSelectedCustomerId(null);
      setCustomerSearch("");
      setPickupAddress("");
      setPickupLat(0); setPickupLng(0);
      setDropoffAddress("");
      setDropoffLat(0); setDropoffLng(0);
      setSelectedRiderId(null);
      setSelectedZoneId(null);
      setRoutePoints([]);
    } catch (e: unknown) {
      if (await handlePaywall(e)) return;
      toast.error(e instanceof Error ? e.message : "Failed to dispatch trip");
    } finally {
      setLoading(false);
    }
  }

  // Centre on whichever end is resolved; once both are, fitToCoordinates takes over.
  const focusPoint =
    pickupLat !== 0 ? { latitude: pickupLat, longitude: pickupLng }
    : dropoffLat !== 0 ? { latitude: dropoffLat, longitude: dropoffLng }
    : { latitude: 6.5244, longitude: 3.3792 };
  const mapRegion = { ...focusPoint, latitudeDelta: 0.05, longitudeDelta: 0.05 };

  const content = (
    <ScrollView style={styles.main} showsVerticalScrollIndicator={false}>
      {/* Top bar */}
      <View style={styles.topBar}>
        <View style={styles.topBarLeft}>
          <Ionicons name="bus-outline" size={20} color="#FFFFFF" />
          <Text style={styles.topBarBrand}>VELO</Text>
        </View>
        <View style={styles.topBarMenu}>
          <Ionicons name="menu" size={22} color="#FFFFFF" />
        </View>
      </View>

      {/* Page title */}
      <View style={styles.pageHeader}>
        <Text style={styles.pageTitle}>New Dispatch</Text>
        <Text style={styles.pageSubtitle}>Configure logistics and assign urban couriers in real-time.</Text>
      </View>

      {/* Order Details card */}
      <View style={styles.orderCard}>
        <View style={styles.orderCardHeader}>
          <Ionicons name="receipt-outline" size={18} color={t.text} />
          <Text style={styles.orderCardTitle}>Order Details</Text>
        </View>

        {/* Customer search */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>CUSTOMER SEARCH</Text>
          <TouchableOpacity
            style={styles.inputRow}
            onPress={() => { setShowCustomerDropdown(!showCustomerDropdown); setShowRiderDropdown(false); }}
            activeOpacity={0.8}
          >
            <Ionicons name="search-outline" size={16} color={t.textSecondary} />
            {selectedCustomer ? (
              <Text style={styles.inputText}>{selectedCustomer.name}</Text>
            ) : (
              <TextInput
                style={styles.inputText}
                placeholder="Enter customer name or ID..."
                placeholderTextColor={t.placeholder}
                value={customerSearch}
                onChangeText={(v) => { setCustomerSearch(v); setShowCustomerDropdown(true); }}
              />
            )}
            {selectedCustomer && (
              <TouchableOpacity onPress={() => { setSelectedCustomerId(null); setCustomerSearch(""); }}>
                <Ionicons name="close-circle" size={16} color={t.textSecondary} />
              </TouchableOpacity>
            )}
          </TouchableOpacity>
          {showCustomerDropdown && !selectedCustomer && (
            <View style={styles.dropdown}>
              {filteredCustomers.slice(0, 4).map((c) => (
                <TouchableOpacity
                  key={c._id}
                  style={styles.dropdownItem}
                  onPress={() => { setSelectedCustomerId(c._id); setCustomerSearch(""); setShowCustomerDropdown(false); if (c.defaultAddress) setDropoffAddress(c.defaultAddress); }}
                >
                  <Ionicons name="person-outline" size={14} color={t.textSecondary} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.dropdownItemText}>{c.name}</Text>
                    {c.phone ? <Text style={styles.dropdownItemSub} numberOfLines={1}>{c.phone}</Text> : null}
                  </View>
                </TouchableOpacity>
              ))}
              {/* Always-present "add new customer" action */}
              <TouchableOpacity
                style={[styles.dropdownItem, { borderBottomWidth: 0, backgroundColor: t.bgTertiary }]}
                onPress={openNewCustomer}
              >
                <Ionicons name="add-circle-outline" size={16} color={t.accent} />
                <Text style={[styles.dropdownItemText, { color: t.accent, fontWeight: "700" }]}>
                  {customerSearch.trim() ? `Add "${customerSearch.trim()}" as new customer` : "Add new customer"}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Pickup — Google Places autocomplete */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>PICKUP ADDRESS</Text>
          <PlacesInput
            value={pickupAddress}
            onChangeText={(t) => { setPickupAddress(t); setPickupLat(0); setPickupLng(0); setShowCustomerDropdown(false); }}
            onPlaceSelected={(addr, lat, lng) => { setPickupAddress(addr); setPickupLat(lat); setPickupLng(lng); }}
            placeholder="Search pickup address..."
            icon="location-outline"
            iconColor={t.success}
          />
          {pickupLat !== 0 && (
            <Text style={{ fontSize: 11, color: t.success, marginTop: 4, marginLeft: 2 }}>
              ✓ Location confirmed ({pickupLat.toFixed(4)}, {pickupLng.toFixed(4)})
            </Text>
          )}
        </View>

        {/* Dropoff — Google Places autocomplete */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>DROPOFF ADDRESS</Text>
          <PlacesInput
            value={dropoffAddress}
            onChangeText={(t) => { setDropoffAddress(t); setDropoffLat(0); setDropoffLng(0); setShowCustomerDropdown(false); }}
            onPlaceSelected={(addr, lat, lng) => { setDropoffAddress(addr); setDropoffLat(lat); setDropoffLng(lng); }}
            placeholder="Search destination address..."
            icon="flag-outline"
            iconColor={t.danger}
          />
          {dropoffLat !== 0 && (
            <Text style={{ fontSize: 11, color: t.success, marginTop: 4, marginLeft: 2 }}>
              ✓ Location confirmed ({dropoffLat.toFixed(4)}, {dropoffLng.toFixed(4)})
            </Text>
          )}
        </View>

        {/* Delivery zone (sets rider fee) */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>DELIVERY ZONE (RIDER FEE)</Text>
          <TouchableOpacity
            style={styles.riderPickerRow}
            onPress={() => { setShowZoneDropdown(!showZoneDropdown); setShowRiderDropdown(false); setShowCustomerDropdown(false); }}
          >
            <Text style={selectedZone ? styles.riderPickerText : styles.riderPickerPlaceholder}>
              {selectedZone ? `${selectedZone.name} · ₦${selectedZone.fee.toLocaleString("en")}` : "Select a zone (optional)..."}
            </Text>
            <Ionicons name={showZoneDropdown ? "chevron-up" : "chevron-down"} size={16} color={t.textSecondary} />
          </TouchableOpacity>
          {showZoneDropdown && (
            <View style={styles.dropdown}>
              {zones.length === 0 ? (
                <View style={{ padding: 14 }}>
                  <Text style={{ color: t.textSecondary, fontSize: 13 }}>
                    No zones yet. Add them in Profile → Delivery Zones.
                  </Text>
                </View>
              ) : (
                zones.map((z) => (
                  <TouchableOpacity
                    key={z._id}
                    style={styles.dropdownItem}
                    onPress={() => { setSelectedZoneId(z._id); setShowZoneDropdown(false); }}
                  >
                    <Ionicons name="location-outline" size={14} color={t.textSecondary} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.dropdownItemText}>{z.name}</Text>
                      <Text style={styles.dropdownItemSub}>Rider earns ₦{z.fee.toLocaleString("en")}</Text>
                    </View>
                  </TouchableOpacity>
                ))
              )}
            </View>
          )}
        </View>

        {/* Assign rider */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>ASSIGN RIDER</Text>
          <TouchableOpacity
            style={styles.riderPickerRow}
            onPress={() => { setShowRiderDropdown(!showRiderDropdown); setShowCustomerDropdown(false); setShowZoneDropdown(false); }}
          >
            <Text style={selectedRider ? styles.riderPickerText : styles.riderPickerPlaceholder}>
              {selectedRider ? `${selectedRider.name} · ${selectedRider.vehicleType}` : "Select available rider..."}
            </Text>
            <Ionicons name={showRiderDropdown ? "chevron-up" : "chevron-down"} size={16} color={t.textSecondary} />
          </TouchableOpacity>
          {showRiderDropdown && (
            <View style={styles.dropdown}>
              {availableRiders.length === 0 ? (
                <View style={{ padding: 14 }}>
                  <Text style={{ color: t.textSecondary, fontSize: 13 }}>No available riders</Text>
                </View>
              ) : (
                availableRiders.map((r) => (
                  <TouchableOpacity
                    key={r._id}
                    style={styles.dropdownItem}
                    onPress={() => { setSelectedRiderId(r._id); setShowRiderDropdown(false); }}
                  >
                    <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: t.bgTertiary, alignItems: "center", justifyContent: "center" }}>
                      <Text style={{ fontSize: 11, fontWeight: "700", color: t.text }}>{r.name.charAt(0)}</Text>
                    </View>
                    <View>
                      <Text style={styles.dropdownItemText}>{r.name}</Text>
                      <Text style={styles.dropdownItemSub}>{r.vehicleType} · ★ {r.rating.toFixed(1)}</Text>
                    </View>
                  </TouchableOpacity>
                ))
              )}
            </View>
          )}
        </View>

        {/* Dispatch button */}
        <TouchableOpacity
          style={[styles.dispatchBtn, loading && styles.dispatchBtnLoading]}
          onPress={handleDispatch}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.dispatchBtnText}>DISPATCH TRIP</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Live tracking map */}
      <View style={styles.mapSection}>
        <View style={styles.mapTrackingPill}>
          <View style={styles.mapTrackingDot} />
          <Text style={styles.mapTrackingText}>ROUTE PREVIEW</Text>
        </View>

        {Platform.OS !== "web" && MapView ? (
          <MapView
            ref={mapRef}
            style={styles.mapView}
            initialRegion={mapRegion}
            customMapStyle={VELO_MAP_STYLE}
          >
            {routePoints.length > 1 && Polyline && (
              <Polyline
                coordinates={routePoints}
                strokeColor="#2563EB"
                strokeWidth={4}
              />
            )}
            {/* Pickup — filled origin dot (Uber-style) */}
            {pickupLat !== 0 && Marker && (
              <Marker
                coordinate={{ latitude: pickupLat, longitude: pickupLng }}
                title="Pickup"
                anchor={{ x: 0.5, y: 0.5 }}
                tracksViewChanges={false}
              >
                <View style={styles.originMarker}>
                  <View style={styles.originDot} />
                </View>
              </Marker>
            )}
            {/* Dropoff — destination pin */}
            {dropoffLat !== 0 && Marker && (
              <Marker
                coordinate={{ latitude: dropoffLat, longitude: dropoffLng }}
                title="Dropoff"
                anchor={{ x: 0.5, y: 1 }}
                tracksViewChanges={false}
              >
                <View style={styles.destMarker}>
                  <Ionicons name="location" size={18} color="#FFFFFF" />
                </View>
              </Marker>
            )}
            {/* ETA bubble pinned on the route, like Uber's "5 min" callout */}
            {routeInfo && routePoints.length > 2 && Marker && (
              <Marker
                coordinate={routePoints[Math.floor(routePoints.length / 2)]}
                anchor={{ x: 0.5, y: 1 }}
                tracksViewChanges={false}
              >
                <View style={styles.etaBubble}>
                  <Text style={styles.etaBubbleText}>{routeInfo.durationMinutes} min</Text>
                  <View style={styles.etaBubbleTail} />
                </View>
              </Marker>
            )}
          </MapView>
        ) : (
          <View style={styles.mapPlaceholder}>
            <Ionicons name="map-outline" size={36} color="rgba(255,255,255,0.25)" />
          </View>
        )}
      </View>

      {/* Est. Distance / Delivery — real road metrics from Directions */}
      <View style={styles.statsRow}>
        <View style={styles.statBox}>
          <Text style={styles.statBoxLabel}>EST. DISTANCE</Text>
          <Text style={styles.statBoxValue}>{routeInfo ? `${routeInfo.distanceKm} km` : "—"}</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statBoxLabel}>EST. DELIVERY</Text>
          <Text style={styles.statBoxValue}>{routeInfo ? `~${routeInfo.durationMinutes} min` : "—"}</Text>
        </View>
      </View>

      {/* Active Dispatches table */}
      <View style={styles.activeSection}>
        <Text style={styles.activeSectionTitle}>Active Dispatches</Text>
        <View style={styles.activeTable}>
          {/* Header */}
          <View style={styles.tableHeader}>
            <Text style={[styles.tableHeaderText, styles.colTripId]}>TRIP ID</Text>
            <Text style={[styles.tableHeaderText, styles.colRider]}>RIDER</Text>
            <Text style={[styles.tableHeaderText, styles.colStatus]}>STATUS</Text>
            <Text style={[styles.tableHeaderText, styles.colTime]}>TIME</Text>
          </View>

          {recentTrips.length === 0 ? (
            <View style={styles.emptyTable}>
              <Text style={styles.emptyTableText}>No active dispatches</Text>
            </View>
          ) : (
            recentTrips.map((trip: Record<string, unknown>, i) => {
              const badge = statusBadge(trip.status as string, t);
              const isLast = i === recentTrips.length - 1;
              const riderName = (trip.riderName as string) ?? "—";
              const initials = riderName !== "—"
                ? riderName.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
                : "?";

              return (
                <View key={trip._id as string} style={[styles.tableRow, isLast && styles.tableRowLast]}>
                  <View style={styles.colTripId}>
                    <Text style={styles.tripIdText}>{TRIP_ID(trip._id as string)}</Text>
                  </View>
                  <View style={styles.colRider}>
                    <View style={styles.riderCell}>
                      <View style={styles.riderAvatar}>
                        <Text style={styles.riderAvatarText}>{initials}</Text>
                      </View>
                      <Text style={styles.riderNameText} numberOfLines={1}>
                        {riderName !== "—" ? riderName.split(" ")[0] : "Unassigned"}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.colStatus}>
                    <View style={[styles.statusChip, { backgroundColor: badge.bg }]}>
                      <Text style={[styles.statusChipText, { color: badge.text }]}>
                        {statusLabel(trip.status as string)}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.colTime}>
                    <Text style={styles.timeText}>{elapsed(trip._creationTime as number)}</Text>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </View>

      {/* New customer modal */}
      <Modal visible={showNewCustomer} transparent animationType="slide">
        <ModalOverlay style={styles.newCustOverlay}>
          <View style={styles.newCustCard}>
            <View style={styles.newCustHandle} />
            <Text style={styles.newCustTitle}>Add Customer</Text>
            <Text style={styles.newCustSubtitle}>
              Create a recipient for this delivery. They don't need the app.
            </Text>

            <Text style={styles.newCustLabel}>FULL NAME</Text>
            <TextInput
              style={styles.newCustInput}
              placeholder="e.g. Rukky Adeyemi"
              placeholderTextColor={t.placeholder}
              value={newCustName}
              onChangeText={setNewCustName}
              autoFocus
            />

            <Text style={styles.newCustLabel}>PHONE (OPTIONAL)</Text>
            <TextInput
              style={styles.newCustInput}
              placeholder="e.g. 0801 234 5678"
              placeholderTextColor={t.placeholder}
              value={newCustPhone}
              onChangeText={setNewCustPhone}
              keyboardType="phone-pad"
            />

            <TouchableOpacity
              style={[styles.newCustPrimaryBtn, creatingCustomer && { opacity: 0.5 }]}
              onPress={handleCreateCustomer}
              disabled={creatingCustomer}
            >
              {creatingCustomer ? (
                <ActivityIndicator color={t.bg} />
              ) : (
                <Text style={styles.newCustPrimaryText}>Add Customer</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity style={styles.newCustCancelBtn} onPress={() => setShowNewCustomer(false)}>
              <Text style={styles.newCustCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </ModalOverlay>
      </Modal>
    </ScrollView>
  );

  if (!isMobile) {
    return (
      <View style={styles.wrapper}>
        <OwnerSidebar active="new-trip" />
        {content}
      </View>
    );
  }

  return <View style={styles.root}>{content}</View>;
}
