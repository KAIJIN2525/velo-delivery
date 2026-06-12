import React, { useMemo, useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  FlatList,
} from "react-native";
import { useQuery, useAction } from "convex/react";
import { useRouter } from "expo-router";
import { api } from "@/convex/_generated/api";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, type Theme } from "../../lib/theme";
import { useToast } from "../../lib/toast";
import ModalOverlay from "../../components/ModalOverlay";

type Bank = { name: string; code: string };

function createStyles(t: Theme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bgSecondary },
    header: {
      backgroundColor: "#000000",
      flexDirection: "row", alignItems: "center", gap: 12,
      paddingHorizontal: 16, paddingTop: 52, paddingBottom: 16,
    },
    backBtn: {
      width: 36, height: 36, borderRadius: 18,
      backgroundColor: "rgba(255,255,255,0.12)",
      alignItems: "center", justifyContent: "center",
    },
    headerTitle: { color: "#FFFFFF", fontSize: 17, fontWeight: "700" },
    body: { padding: 16 },
    intro: { fontSize: 13, color: t.textSecondary, lineHeight: 19, marginBottom: 20 },
    // Saved card
    savedCard: {
      backgroundColor: t.surface, borderRadius: 16, padding: 18,
      borderWidth: 1, borderColor: t.border, marginBottom: 20,
    },
    savedHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 },
    savedTitle: { fontSize: 13, fontWeight: "700", color: t.success },
    savedRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6 },
    savedLabel: { fontSize: 13, color: t.textSecondary },
    savedValue: { fontSize: 13, color: t.text, fontWeight: "600" },
    label: { fontSize: 11, fontWeight: "700", color: t.textSecondary, letterSpacing: 0.5, marginBottom: 8, marginTop: 4 },
    selectRow: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      borderWidth: 1, borderColor: t.border, borderRadius: 12,
      paddingHorizontal: 14, paddingVertical: 15, backgroundColor: t.surface, marginBottom: 16,
    },
    selectText: { fontSize: 15, color: t.text },
    selectPlaceholder: { fontSize: 15, color: t.placeholder },
    input: {
      borderWidth: 1, borderColor: t.border, borderRadius: 12,
      paddingHorizontal: 14, paddingVertical: 15, fontSize: 15, color: t.text,
      backgroundColor: t.surface, marginBottom: 12,
    },
    resolvedBox: {
      flexDirection: "row", alignItems: "center", gap: 8,
      backgroundColor: t.successLight, borderRadius: 10, padding: 12, marginBottom: 16,
    },
    resolvedText: { color: t.success, fontSize: 14, fontWeight: "700", flex: 1 },
    saveBtn: { backgroundColor: t.text, borderRadius: 12, paddingVertical: 16, alignItems: "center", marginTop: 4 },
    saveBtnText: { color: t.bg, fontWeight: "700", fontSize: 15 },
    saveBtnDisabled: { opacity: 0.4 },
    // Bank picker modal
    modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
    modalCard: {
      backgroundColor: t.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24,
      paddingTop: 12, paddingBottom: 24, maxHeight: "80%",
      borderTopWidth: 1, borderColor: t.border,
    },
    modalHandle: { width: 40, height: 4, backgroundColor: t.border, borderRadius: 2, alignSelf: "center", marginBottom: 12 },
    modalTitle: { fontSize: 18, fontWeight: "800", color: t.text, paddingHorizontal: 20, marginBottom: 12 },
    searchBar: {
      flexDirection: "row", alignItems: "center", gap: 8,
      marginHorizontal: 20, marginBottom: 8,
      backgroundColor: t.bgSecondary, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10,
      borderWidth: 1, borderColor: t.border,
    },
    searchInput: { flex: 1, fontSize: 14, color: t.text },
    bankRow: { paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: t.border },
    bankRowText: { fontSize: 15, color: t.text },
    loadingBox: { padding: 40, alignItems: "center" },
  });
}

export default function PayoutScreen() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const router = useRouter();
  const toast = useToast();

  const rider = useQuery(api.riders.getMyRider);
  const listBanks = useAction(api.paystack.listBanks);
  const resolveAccount = useAction(api.paystack.resolveAccount);
  const setupRiderPayout = useAction(api.paystack.setupRiderPayout);

  const [banks, setBanks] = useState<Bank[]>([]);
  const [bankModal, setBankModal] = useState(false);
  const [bankSearch, setBankSearch] = useState("");
  const [bank, setBank] = useState<Bank | null>(null);
  const [accountNumber, setAccountNumber] = useState("");
  const [resolvedName, setResolvedName] = useState<string | null>(null);
  const [resolving, setResolving] = useState(false);
  const [saving, setSaving] = useState(false);

  // Load bank list once
  useEffect(() => {
    listBanks({})
      .then((list: Bank[]) => {
        // Paystack returns duplicate codes/names — keep one entry per name+code
        const seen = new Set<string>();
        const unique = list.filter((b: Bank) => {
          const k = `${b.name}|${b.code}`;
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        });
        setBanks(unique);
      })
      .catch(() => {});
  }, []);

  // Auto-resolve once we have a 10-digit account number + a bank
  useEffect(() => {
    setResolvedName(null);
    if (!bank || accountNumber.length !== 10) return;
    let cancelled = false;
    setResolving(true);
    resolveAccount({ accountNumber, bankCode: bank.code })
      .then((r) => { if (!cancelled) setResolvedName(r?.accountName ?? null); })
      .catch(() => { if (!cancelled) setResolvedName(null); })
      .finally(() => { if (!cancelled) setResolving(false); });
    return () => { cancelled = true; };
  }, [bank?.code, accountNumber]);

  const filteredBanks = bankSearch
    ? banks.filter((b) => b.name.toLowerCase().includes(bankSearch.toLowerCase()))
    : banks;

  async function handleSave() {
    if (!bank) { toast.error("Select your bank."); return; }
    if (accountNumber.length !== 10) { toast.error("Enter a valid 10-digit account number."); return; }
    if (!resolvedName) { toast.error("We couldn't verify that account. Check the details."); return; }
    setSaving(true);
    try {
      await setupRiderPayout({ bankName: bank.name, bankCode: bank.code, accountNumber });
      toast.success("Payout account saved.");
      setAccountNumber("");
      setBank(null);
      setResolvedName(null);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to save payout account.");
    } finally { setSaving(false); }
  }

  const hasSaved = !!rider?.recipientCode;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={18} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Payout Account</Text>
      </View>

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Text style={styles.intro}>
          Add the bank account where you'd like to receive your delivery earnings. Your
          fleet owner pays you directly to this account.
        </Text>

        {hasSaved && (
          <View style={styles.savedCard}>
            <View style={styles.savedHeader}>
              <Ionicons name="checkmark-circle" size={16} color={t.success} />
              <Text style={styles.savedTitle}>CURRENT PAYOUT ACCOUNT</Text>
            </View>
            <View style={styles.savedRow}>
              <Text style={styles.savedLabel}>Bank</Text>
              <Text style={styles.savedValue}>{rider?.bankName}</Text>
            </View>
            <View style={styles.savedRow}>
              <Text style={styles.savedLabel}>Account</Text>
              <Text style={styles.savedValue}>{rider?.accountNumber}</Text>
            </View>
            <View style={styles.savedRow}>
              <Text style={styles.savedLabel}>Name</Text>
              <Text style={styles.savedValue}>{rider?.accountName}</Text>
            </View>
          </View>
        )}

        <Text style={styles.label}>{hasSaved ? "UPDATE BANK" : "BANK"}</Text>
        <TouchableOpacity style={styles.selectRow} onPress={() => setBankModal(true)}>
          <Text style={bank ? styles.selectText : styles.selectPlaceholder}>
            {bank ? bank.name : "Select your bank..."}
          </Text>
          <Ionicons name="chevron-down" size={16} color={t.textSecondary} />
        </TouchableOpacity>

        <Text style={styles.label}>ACCOUNT NUMBER</Text>
        <TextInput
          style={styles.input}
          placeholder="10-digit account number"
          placeholderTextColor={t.placeholder}
          value={accountNumber}
          onChangeText={(v) => setAccountNumber(v.replace(/[^0-9]/g, "").slice(0, 10))}
          keyboardType="number-pad"
        />

        {resolving && (
          <View style={styles.resolvedBox}>
            <ActivityIndicator size="small" color={t.success} />
            <Text style={styles.resolvedText}>Verifying account…</Text>
          </View>
        )}
        {!resolving && resolvedName && (
          <View style={styles.resolvedBox}>
            <Ionicons name="checkmark-circle" size={16} color={t.success} />
            <Text style={styles.resolvedText}>{resolvedName}</Text>
          </View>
        )}

        <TouchableOpacity
          style={[styles.saveBtn, (!resolvedName || saving) && styles.saveBtnDisabled]}
          onPress={handleSave}
          disabled={!resolvedName || saving}
        >
          {saving ? <ActivityIndicator color={t.bg} /> : (
            <Text style={styles.saveBtnText}>{hasSaved ? "Update Payout Account" : "Save Payout Account"}</Text>
          )}
        </TouchableOpacity>
      </ScrollView>

      {/* Bank picker */}
      <Modal visible={bankModal} transparent animationType="slide">
        <ModalOverlay style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Select Bank</Text>
            <View style={styles.searchBar}>
              <Ionicons name="search-outline" size={16} color={t.textSecondary} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search banks..."
                placeholderTextColor={t.placeholder}
                value={bankSearch}
                onChangeText={setBankSearch}
              />
            </View>
            {banks.length === 0 ? (
              <View style={styles.loadingBox}><ActivityIndicator color={t.text} /></View>
            ) : (
              <FlatList
                data={filteredBanks}
                keyExtractor={(b, i) => `${b.code}-${i}`}
                keyboardShouldPersistTaps="handled"
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.bankRow}
                    onPress={() => { setBank(item); setBankModal(false); setBankSearch(""); }}
                  >
                    <Text style={styles.bankRowText}>{item.name}</Text>
                  </TouchableOpacity>
                )}
              />
            )}
          </View>
        </ModalOverlay>
      </Modal>
    </View>
  );
}
