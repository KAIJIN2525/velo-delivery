import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
} from "react-native";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, type Theme } from "../../lib/theme";
import { useToast } from "../../lib/toast";

function createStyles(t: Theme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bgSecondary },
    header: {
      backgroundColor: "#000000",
      paddingHorizontal: 20,
      paddingTop: 52,
      paddingBottom: 20,
    },
    title: { color: "#FFFFFF", fontSize: 20, fontWeight: "700" },
    defaultCard: {
      backgroundColor: t.surface,
      marginHorizontal: 16,
      marginTop: 16,
      borderRadius: 14,
      padding: 14,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      borderWidth: 1,
      borderColor: t.border,
    },
    defaultIconBox: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: t.bgTertiary,
      alignItems: "center",
      justifyContent: "center",
    },
    defaultLabel: { fontSize: 11, fontWeight: "700", color: t.textSecondary, marginBottom: 3, letterSpacing: 0.3 },
    defaultAddr: { fontSize: 13, color: t.text, fontWeight: "500" },
    listContent: { padding: 16, gap: 10 },
    emptyState: { alignItems: "center", paddingVertical: 50 },
    emptyText: { color: t.textSecondary, fontSize: 14, textAlign: "center", marginTop: 12 },
    addrCard: {
      backgroundColor: t.surface,
      borderRadius: 14,
      padding: 14,
      borderWidth: 1,
      borderColor: t.border,
    },
    addrRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
    addrTextContent: { flex: 1 },
    addrText: { fontSize: 14, color: t.text, fontWeight: "500", marginBottom: 10 },
    addrActions: { flexDirection: "row", gap: 8 },
    setDefaultBtn: {
      borderRadius: 8,
      paddingHorizontal: 12,
      paddingVertical: 6,
      backgroundColor: t.bgTertiary,
      borderWidth: 1,
      borderColor: t.border,
    },
    setDefaultText: { fontSize: 12, color: t.text, fontWeight: "600" },
    removeBtn: { fontSize: 12, color: t.danger, fontWeight: "600", paddingVertical: 6 },
    addSection: { paddingTop: 4 },
    addForm: { gap: 10 },
    inputWrapper: {
      flexDirection: "row",
      alignItems: "center",
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      backgroundColor: t.surface,
      gap: 10,
    },
    input: { flex: 1, paddingVertical: 14, fontSize: 15, color: t.text },
    formBtns: { flexDirection: "row", gap: 10 },
    cancelBtn: {
      flex: 1,
      borderRadius: 12,
      paddingVertical: 13,
      alignItems: "center",
      backgroundColor: t.bgTertiary,
      borderWidth: 1,
      borderColor: t.border,
    },
    cancelBtnText: { fontSize: 14, color: t.text, fontWeight: "600" },
    saveBtn: {
      flex: 1,
      borderRadius: 12,
      paddingVertical: 13,
      alignItems: "center",
      backgroundColor: t.text,
    },
    saveBtnText: { fontSize: 14, color: t.bg, fontWeight: "700" },
    addBtn: {
      borderRadius: 14,
      paddingVertical: 14,
      alignItems: "center",
      flexDirection: "row",
      justifyContent: "center",
      gap: 6,
      borderWidth: 1.5,
      borderColor: t.border,
      backgroundColor: t.surface,
    },
    addBtnText: { fontSize: 14, color: t.text, fontWeight: "600" },
  });
}

export default function CustomerAddresses() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);

  const toast = useToast();
  const customer = useQuery(api.customers.getMyCustomer);
  const updateAddresses = useMutation(api.customers.updateSavedAddresses);
  const updateDefault = useMutation(api.customers.updateDefaultAddress);
  const [newAddr, setNewAddr] = useState("");
  const [adding, setAdding] = useState(false);

  const addresses = customer?.savedAddresses ?? [];

  async function handleAdd() {
    if (!newAddr.trim()) return;
    try {
      await updateAddresses({ savedAddresses: [...addresses, newAddr.trim()] });
      setNewAddr("");
      setAdding(false);
      toast.success("Address saved.");
    } catch {
      toast.error("Failed to save address.");
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Saved Addresses</Text>
      </View>

      {customer?.defaultAddress && (
        <View style={styles.defaultCard}>
          <View style={styles.defaultIconBox}>
            <Ionicons name="home-outline" size={16} color={t.textSecondary} />
          </View>
          <View>
            <Text style={styles.defaultLabel}>DEFAULT ADDRESS</Text>
            <Text style={styles.defaultAddr}>{customer.defaultAddress}</Text>
          </View>
        </View>
      )}

      <FlatList
        data={addresses}
        keyExtractor={(a, i) => `${i}-${a}`}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="location-outline" size={40} color={t.textTertiary} />
            <Text style={styles.emptyText}>No saved addresses yet.{"\n"}Add one below.</Text>
          </View>
        }
        ListFooterComponent={
          <View style={styles.addSection}>
            {adding ? (
              <View style={styles.addForm}>
                <View style={styles.inputWrapper}>
                  <Ionicons name="location-outline" size={18} color={t.textTertiary} />
                  <TextInput
                    style={styles.input}
                    placeholder="Enter address"
                    value={newAddr}
                    onChangeText={setNewAddr}
                    placeholderTextColor={t.placeholder}
                    autoFocus
                  />
                </View>
                <View style={styles.formBtns}>
                  <TouchableOpacity style={styles.cancelBtn} onPress={() => setAdding(false)}>
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.saveBtn} onPress={handleAdd}>
                    <Text style={styles.saveBtnText}>Save</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <TouchableOpacity style={styles.addBtn} onPress={() => setAdding(true)}>
                <Ionicons name="add-circle-outline" size={18} color={t.text} />
                <Text style={styles.addBtnText}>Add Address</Text>
              </TouchableOpacity>
            )}
          </View>
        }
        renderItem={({ item: addr }) => (
          <View style={styles.addrCard}>
            <View style={styles.addrRow}>
              <Ionicons name="location-outline" size={18} color={t.textSecondary} style={{ marginTop: 1 }} />
              <View style={styles.addrTextContent}>
                <Text style={styles.addrText}>{addr}</Text>
                <View style={styles.addrActions}>
                  <TouchableOpacity
                    style={styles.setDefaultBtn}
                    onPress={() => {
                      updateDefault({ address: addr, latitude: 0, longitude: 0 });
                      toast.success(`"${addr}" is now your default.`);
                    }}
                  >
                    <Text style={styles.setDefaultText}>Set Default</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => updateAddresses({ savedAddresses: addresses.filter((a) => a !== addr) })}
                  >
                    <Text style={styles.removeBtn}>Remove</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </View>
        )}
      />
    </View>
  );
}
