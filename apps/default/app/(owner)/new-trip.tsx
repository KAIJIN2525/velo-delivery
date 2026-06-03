import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  useWindowDimensions,
  ActivityIndicator,
} from "react-native";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { Ionicons } from "@expo/vector-icons";
import OwnerSidebar from "../../components/OwnerSidebar";
import { useTheme, type Theme } from "../../lib/theme";

function createStyles(t: Theme) {
  return StyleSheet.create({
    wrapper: { flex: 1, flexDirection: "row", backgroundColor: t.bg },
    main: { flex: 1, backgroundColor: t.bgSecondary },
    header: {
      backgroundColor: t.bg,
      paddingHorizontal: 24,
      paddingTop: 52,
      paddingBottom: 20,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
    },
    pageTitle: { fontSize: 22, fontWeight: "800", color: t.text, letterSpacing: -0.5 },
    pageSubtitle: { fontSize: 13, color: t.textSecondary, marginTop: 3 },
    content: { padding: 20, paddingBottom: 60 },
    fieldGroup: { marginBottom: 16 },
    label: { fontSize: 12, fontWeight: "700", color: t.textSecondary, marginBottom: 8, letterSpacing: 0.5 },
    inputWrapper: {
      flexDirection: "row",
      alignItems: "flex-start",
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      backgroundColor: t.surface,
    },
    inputIcon: { marginTop: 15, marginRight: 10 },
    input: {
      flex: 1,
      paddingVertical: 14,
      fontSize: 15,
      color: t.text,
    },
    inputMultiline: { minHeight: 80, textAlignVertical: "top" as const },
    pickerBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 14,
      backgroundColor: t.surface,
    },
    pickerText: { fontSize: 15, color: t.text, flex: 1 },
    pickerPlaceholder: { color: t.placeholder },
    dropdown: {
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: 12,
      marginTop: 6,
      backgroundColor: t.surface,
      overflow: "hidden" as const,
      maxHeight: 220,
    },
    dropdownItem: {
      paddingHorizontal: 16,
      paddingVertical: 13,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
    },
    dropdownItemText: { fontSize: 14, color: t.text, fontWeight: "500" },
    dropdownItemSub: { fontSize: 12, color: t.textSecondary, marginTop: 2 },
    dropdownEmpty: { padding: 16, color: t.textSecondary, fontSize: 14 },
    hintBox: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 8,
      backgroundColor: t.bgTertiary,
      borderRadius: 10,
      padding: 12,
      marginTop: 6,
    },
    hintText: { fontSize: 12, color: t.textSecondary, flex: 1, lineHeight: 18 },
    suggestionsBox: {
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: 12,
      marginTop: 4,
      backgroundColor: t.surface,
      overflow: "hidden" as const,
    },
    suggestionsLabel: {
      fontSize: 11,
      fontWeight: "700",
      color: t.textTertiary,
      letterSpacing: 0.4,
      paddingHorizontal: 14,
      paddingTop: 10,
      paddingBottom: 6,
    },
    suggestionItem: {
      flexDirection: "row" as const,
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 14,
      paddingVertical: 11,
      borderTopWidth: 1,
      borderTopColor: t.border,
    },
    suggestionText: { fontSize: 13, color: t.text, flex: 1 },
    dispatchBtn: {
      backgroundColor: t.text,
      borderRadius: 14,
      paddingVertical: 16,
      alignItems: "center",
      marginTop: 8,
      flexDirection: "row",
      justifyContent: "center",
      gap: 8,
    },
    dispatchBtnDisabled: { opacity: 0.4 },
    dispatchBtnText: { color: t.bg, fontWeight: "700", fontSize: 16 },
  });
}

export default function NewTripScreen() {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);

  const customers = useQuery(api.customers.listAll) ?? [];
  const availableRiders = useQuery(api.riders.listAvailable) ?? [];
  const recentTrips = useQuery(api.trips.listAll) ?? [];
  const createTrip = useMutation(api.trips.createTrip);

  // Collect unique recent addresses from past trips
  const recentAddresses = useMemo(() => {
    const seen = new Set<string>();
    const addrs: string[] = [];
    for (const trip of recentTrips) {
      const t = trip as Record<string, unknown>;
      const p = t.pickupAddress as string;
      const d = t.dropoffAddress as string;
      if (p && !seen.has(p)) { seen.add(p); addrs.push(p); }
      if (d && !seen.has(d)) { seen.add(d); addrs.push(d); }
      if (addrs.length >= 8) break;
    }
    return addrs;
  }, [recentTrips]);

  const [selectedCustomerId, setSelectedCustomerId] = useState<Id<"customers"> | null>(null);
  const [pickupAddress, setPickupAddress] = useState("");
  const [dropoffAddress, setDropoffAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [selectedRiderId, setSelectedRiderId] = useState<Id<"riders"> | null>(null);
  const [loading, setLoading] = useState(false);
  const [showCustomerPicker, setShowCustomerPicker] = useState(false);
  const [showRiderPicker, setShowRiderPicker] = useState(false);
  const [pickupFocused, setPickupFocused] = useState(false);
  const [dropoffFocused, setDropoffFocused] = useState(false);

  const selectedCustomer = customers.find((c) => c._id === selectedCustomerId);
  const selectedRider = availableRiders.find((r) => r._id === selectedRiderId);

  async function handleDispatch() {
    if (!selectedCustomerId || !pickupAddress.trim() || !dropoffAddress.trim()) {
      Alert.alert("Error", "Please fill in customer, pickup, and dropoff address");
      return;
    }
    setLoading(true);
    try {
      await createTrip({
        customerId: selectedCustomerId,
        pickupAddress: pickupAddress.trim(),
        pickupLat: 0,
        pickupLng: 0,
        dropoffAddress: dropoffAddress.trim(),
        dropoffLat: 0,
        dropoffLng: 0,
        assignedRiderId: selectedRiderId ?? undefined,
        notesToRider: notes.trim() || undefined,
      });
      Alert.alert("Dispatched", "Trip created successfully!", [
        {
          text: "OK",
          onPress: () => {
            setSelectedCustomerId(null);
            setPickupAddress("");
            setDropoffAddress("");
            setNotes("");
            setSelectedRiderId(null);
          },
        },
      ]);
    } catch (e: unknown) {
      Alert.alert("Error", e instanceof Error ? e.message : "Failed to create trip");
    } finally {
      setLoading(false);
    }
  }

  const content = (
    <ScrollView style={styles.main}>
      <View style={styles.header}>
        <Text style={styles.pageTitle}>New Dispatch</Text>
        <Text style={styles.pageSubtitle}>Schedule a delivery trip</Text>
      </View>
      <View style={styles.content}>
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>CUSTOMER</Text>
          <TouchableOpacity
            style={styles.pickerBtn}
            onPress={() => { setShowCustomerPicker(!showCustomerPicker); setShowRiderPicker(false); }}
          >
            <Text style={[styles.pickerText, !selectedCustomer && styles.pickerPlaceholder]}>
              {selectedCustomer ? selectedCustomer.name : "Select a customer..."}
            </Text>
            <Ionicons name={showCustomerPicker ? "chevron-up" : "chevron-down"} size={16} color={t.textSecondary} />
          </TouchableOpacity>
          {showCustomerPicker && (
            <View style={styles.dropdown}>
              {customers.length === 0 ? (
                <Text style={styles.dropdownEmpty}>No customers registered yet</Text>
              ) : (
                customers.map((c) => (
                  <TouchableOpacity
                    key={c._id}
                    style={styles.dropdownItem}
                    onPress={() => {
                      setSelectedCustomerId(c._id);
                      setShowCustomerPicker(false);
                      if (c.defaultAddress) setDropoffAddress(c.defaultAddress);
                    }}
                  >
                    <Text style={styles.dropdownItemText}>{c.name}</Text>
                    <Text style={styles.dropdownItemSub}>{c.defaultAddress ?? "No default address"}</Text>
                  </TouchableOpacity>
                ))
              )}
            </View>
          )}
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>PICKUP ADDRESS</Text>
          <View style={styles.inputWrapper}>
            <Ionicons name="ellipse" size={10} color={t.success} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Enter pickup address"
              value={pickupAddress}
              onChangeText={setPickupAddress}
              onFocus={() => setPickupFocused(true)}
              onBlur={() => setTimeout(() => setPickupFocused(false), 150)}
              placeholderTextColor={t.placeholder}
              multiline
            />
          </View>
          {pickupFocused && recentAddresses.length > 0 && (
            <View style={styles.suggestionsBox}>
              <Text style={styles.suggestionsLabel}>RECENT ADDRESSES</Text>
              {recentAddresses.slice(0, 4).map((addr, i) => (
                <TouchableOpacity
                  key={i}
                  style={styles.suggestionItem}
                  onPress={() => { setPickupAddress(addr); setPickupFocused(false); }}
                >
                  <Ionicons name="time-outline" size={14} color={t.textTertiary} />
                  <Text style={styles.suggestionText} numberOfLines={1}>{addr}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>DROPOFF ADDRESS</Text>
          <View style={styles.inputWrapper}>
            <Ionicons name="ellipse" size={10} color={t.danger} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Enter dropoff address"
              value={dropoffAddress}
              onChangeText={setDropoffAddress}
              onFocus={() => setDropoffFocused(true)}
              onBlur={() => setTimeout(() => setDropoffFocused(false), 150)}
              placeholderTextColor={t.placeholder}
              multiline
            />
          </View>
          {dropoffFocused && recentAddresses.length > 0 && (
            <View style={styles.suggestionsBox}>
              <Text style={styles.suggestionsLabel}>RECENT ADDRESSES</Text>
              {recentAddresses.slice(0, 4).map((addr, i) => (
                <TouchableOpacity
                  key={i}
                  style={styles.suggestionItem}
                  onPress={() => { setDropoffAddress(addr); setDropoffFocused(false); }}
                >
                  <Ionicons name="time-outline" size={14} color={t.textTertiary} />
                  <Text style={styles.suggestionText} numberOfLines={1}>{addr}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>NOTES TO RIDER (OPTIONAL)</Text>
          <View style={styles.inputWrapper}>
            <Ionicons name="document-text-outline" size={18} color={t.textTertiary} style={styles.inputIcon} />
            <TextInput
              style={[styles.input, styles.inputMultiline]}
              placeholder="Special instructions, access codes..."
              value={notes}
              onChangeText={setNotes}
              placeholderTextColor={t.placeholder}
              multiline
            />
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>ASSIGN RIDER</Text>
          <TouchableOpacity
            style={styles.pickerBtn}
            onPress={() => { setShowRiderPicker(!showRiderPicker); setShowCustomerPicker(false); }}
          >
            <Text style={[styles.pickerText, !selectedRider && styles.pickerPlaceholder]}>
              {selectedRider ? `${selectedRider.name} · ${selectedRider.vehicleType}` : "Select available rider (optional)"}
            </Text>
            <Ionicons name={showRiderPicker ? "chevron-up" : "chevron-down"} size={16} color={t.textSecondary} />
          </TouchableOpacity>
          {showRiderPicker && (
            <View style={styles.dropdown}>
              {availableRiders.length === 0 ? (
                <Text style={styles.dropdownEmpty}>No available riders right now</Text>
              ) : (
                availableRiders.map((r) => (
                  <TouchableOpacity
                    key={r._id}
                    style={styles.dropdownItem}
                    onPress={() => { setSelectedRiderId(r._id); setShowRiderPicker(false); }}
                  >
                    <Text style={styles.dropdownItemText}>{r.name}</Text>
                    <Text style={styles.dropdownItemSub}>{r.vehicleType} · ★ {r.rating.toFixed(1)}</Text>
                  </TouchableOpacity>
                ))
              )}
            </View>
          )}
        </View>

        {!selectedRiderId && (
          <View style={styles.hintBox}>
            <Ionicons name="information-circle-outline" size={16} color={t.textSecondary} />
            <Text style={styles.hintText}>
              Leave unassigned to create a pending trip. You can assign a rider later from Active Trips.
            </Text>
          </View>
        )}

        <TouchableOpacity
          style={[styles.dispatchBtn, loading && styles.dispatchBtnDisabled]}
          onPress={handleDispatch}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={t.bg} />
          ) : (
            <>
              <Ionicons name="send-outline" size={18} color={t.bg} />
              <Text style={styles.dispatchBtnText}>Dispatch Trip</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );

  if (isMobile) return content;
  return (
    <View style={styles.wrapper}>
      <OwnerSidebar active="new-trip" />
      {content}
    </View>
  );
}
