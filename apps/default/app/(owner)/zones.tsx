import React, { useMemo, useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  ActivityIndicator,
  useWindowDimensions,
} from "react-native";
import { useQuery, useMutation } from "convex/react";
import { useRouter } from "expo-router";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { Ionicons } from "@expo/vector-icons";
import OwnerSidebar from "../../components/OwnerSidebar";
import { useTheme, type Theme } from "../../lib/theme";
import { useToast } from "../../lib/toast";
import { useConfirm } from "../../lib/confirm";
import { usePaywall } from "../../lib/plan";
import ModalOverlay from "../../components/ModalOverlay";

function createStyles(t: Theme) {
  const isLight = t.bg === "#FFFFFF";
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: t.bgSecondary },
    wrapper: { flex: 1, flexDirection: "row" },
    main: { flex: 1, backgroundColor: t.bgSecondary },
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
    headerTitle: { color: "#FFFFFF", fontSize: 17, fontWeight: "700", flex: 1 },
    addBtn: {
      flexDirection: "row", alignItems: "center", gap: 6,
      backgroundColor: "rgba(255,255,255,0.15)", borderRadius: 10,
      paddingHorizontal: 12, paddingVertical: 8,
    },
    addBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },
    intro: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 4 },
    introText: { fontSize: 13, color: t.textSecondary, lineHeight: 19 },
    list: { padding: 16, gap: 10 },
    zoneCard: {
      backgroundColor: isLight ? "#F2EDE4" : "#1A1A1A",
      borderRadius: 14, padding: 16,
      borderWidth: 1, borderColor: isLight ? "#E4DDD3" : "#2D2D2D",
    },
    zoneCardInactive: { opacity: 0.5 },
    zoneTop: { flexDirection: "row", alignItems: "center", gap: 12 },
    zoneIconBox: {
      width: 40, height: 40, borderRadius: 11,
      backgroundColor: isLight ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.08)",
      alignItems: "center", justifyContent: "center",
    },
    zoneName: { fontSize: 16, fontWeight: "700", color: t.text },
    zoneFee: { fontSize: 13, color: t.textSecondary, marginTop: 1 },
    zoneActions: { flexDirection: "row", gap: 8, marginLeft: "auto" },
    iconBtn: {
      width: 34, height: 34, borderRadius: 9,
      backgroundColor: t.surface, borderWidth: 1, borderColor: t.border,
      alignItems: "center", justifyContent: "center",
    },
    zoneDivider: { height: 1, backgroundColor: t.border, marginVertical: 12 },
    zoneBottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    statusToggle: { flexDirection: "row", alignItems: "center", gap: 6 },
    statusDot: { width: 8, height: 8, borderRadius: 4 },
    statusText: { fontSize: 12, fontWeight: "600" },
    feeBig: { fontSize: 20, fontWeight: "800", color: t.text },
    emptyState: { alignItems: "center", paddingVertical: 60 },
    emptyText: { color: t.textSecondary, fontSize: 14, marginTop: 12, textAlign: "center" },
    // Modal
    modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
    modalCard: {
      backgroundColor: t.surface,
      borderTopLeftRadius: 24, borderTopRightRadius: 24,
      padding: 24,
      borderTopWidth: 1, borderLeftWidth: 1, borderRightWidth: 1, borderColor: t.border,
    },
    modalHandle: { width: 40, height: 4, backgroundColor: t.border, borderRadius: 2, alignSelf: "center", marginBottom: 20 },
    modalTitle: { fontSize: 20, fontWeight: "800", color: t.text, marginBottom: 20 },
    label: { fontSize: 11, fontWeight: "700", color: t.textSecondary, letterSpacing: 0.5, marginBottom: 8 },
    input: {
      borderWidth: 1, borderColor: t.border, borderRadius: 12,
      paddingHorizontal: 14, paddingVertical: 14,
      fontSize: 15, color: t.text, backgroundColor: t.bgSecondary, marginBottom: 16,
    },
    feeInputRow: {
      flexDirection: "row", alignItems: "center",
      borderWidth: 1, borderColor: t.border, borderRadius: 12,
      paddingHorizontal: 14, backgroundColor: t.bgSecondary, marginBottom: 16,
    },
    naira: { fontSize: 18, fontWeight: "800", color: t.textSecondary, marginRight: 8 },
    feeInput: { flex: 1, paddingVertical: 14, fontSize: 18, fontWeight: "800", color: t.text },
    primaryBtn: { backgroundColor: t.text, borderRadius: 12, paddingVertical: 15, alignItems: "center" },
    primaryBtnText: { color: t.bg, fontWeight: "700", fontSize: 15 },
    cancelBtn: { alignItems: "center", paddingVertical: 14 },
    cancelBtnText: { color: t.textSecondary, fontWeight: "500", fontSize: 14 },
  });
}

type EditTarget = { id: Id<"deliveryZones">; name: string; fee: number } | null;

export default function ZonesScreen() {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const handlePaywall = usePaywall();

  const zones = useQuery(api.deliveryZones.listMine) ?? [];
  const ensureDefaults = useMutation(api.deliveryZones.ensureDefaults);
  const createZone = useMutation(api.deliveryZones.create);
  const updateZone = useMutation(api.deliveryZones.update);
  const removeZone = useMutation(api.deliveryZones.remove);

  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<EditTarget>(null);
  const [name, setName] = useState("");
  const [fee, setFee] = useState("");
  const [saving, setSaving] = useState(false);

  // Seed defaults once for new owners
  useEffect(() => { ensureDefaults({}).catch(() => {}); }, []);

  function openCreate() {
    setEditTarget(null);
    setName("");
    setFee("");
    setModalOpen(true);
  }

  function openEdit(zone: { _id: Id<"deliveryZones">; name: string; fee: number }) {
    setEditTarget({ id: zone._id, name: zone.name, fee: zone.fee });
    setName(zone.name);
    setFee(String(zone.fee));
    setModalOpen(true);
  }

  async function handleSave() {
    const feeNum = parseFloat(fee);
    if (!name.trim()) { toast.error("Enter a zone name."); return; }
    if (!fee || isNaN(feeNum) || feeNum < 0) { toast.error("Enter a valid fee."); return; }
    setSaving(true);
    try {
      if (editTarget) {
        await updateZone({ zoneId: editTarget.id, name: name.trim(), fee: feeNum });
        toast.success("Zone updated.");
      } else {
        await createZone({ name: name.trim(), fee: feeNum });
        toast.success("Zone added.");
      }
      setModalOpen(false);
    } catch (e: unknown) {
      if (await handlePaywall(e)) return;
      toast.error(e instanceof Error ? e.message : "Failed to save zone.");
    } finally { setSaving(false); }
  }

  async function handleDelete(zone: { _id: Id<"deliveryZones">; name: string }) {
    const ok = await confirm({
      title: "Delete Zone?",
      message: `"${zone.name}" will be removed. Existing trips keep their saved fee.`,
      confirmText: "Delete",
      destructive: true,
      icon: "trash-outline",
    });
    if (!ok) return;
    try {
      await removeZone({ zoneId: zone._id });
      toast.success("Zone deleted.");
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to delete zone.");
    }
  }

  const content = (
    <View style={styles.main}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.replace("/(owner)/profile")}>
          <Ionicons name="chevron-back" size={18} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Delivery Zones</Text>
        <TouchableOpacity style={styles.addBtn} onPress={openCreate}>
          <Ionicons name="add" size={16} color="#FFFFFF" />
          <Text style={styles.addBtnText}>Add Zone</Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={styles.intro}>
          <Text style={styles.introText}>
            Set the rider fee for each delivery area. When you dispatch a trip, the zone's fee
            becomes the rider's agreed pay. Adjust these anytime as your rates change.
          </Text>
        </View>

        <View style={styles.list}>
          {zones.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="map-outline" size={44} color={t.textTertiary} />
              <Text style={styles.emptyText}>No zones yet.{"\n"}Tap "Add Zone" to create one.</Text>
            </View>
          ) : (
            zones.map((zone) => (
              <View key={zone._id} style={[styles.zoneCard, !zone.isActive && styles.zoneCardInactive]}>
                <View style={styles.zoneTop}>
                  <View style={styles.zoneIconBox}>
                    <Ionicons name="location-outline" size={18} color={t.text} />
                  </View>
                  <View>
                    <Text style={styles.zoneName}>{zone.name}</Text>
                    <Text style={styles.zoneFee}>Rider fee per delivery</Text>
                  </View>
                  <View style={styles.zoneActions}>
                    <TouchableOpacity style={styles.iconBtn} onPress={() => openEdit(zone)}>
                      <Ionicons name="pencil-outline" size={15} color={t.text} />
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.iconBtn} onPress={() => handleDelete(zone)}>
                      <Ionicons name="trash-outline" size={15} color={t.danger} />
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.zoneDivider} />

                <View style={styles.zoneBottom}>
                  <TouchableOpacity
                    style={styles.statusToggle}
                    onPress={() => updateZone({ zoneId: zone._id, isActive: !zone.isActive })}
                  >
                    <View style={[styles.statusDot, { backgroundColor: zone.isActive ? t.success : t.textTertiary }]} />
                    <Text style={[styles.statusText, { color: zone.isActive ? t.success : t.textSecondary }]}>
                      {zone.isActive ? "ACTIVE" : "INACTIVE"}
                    </Text>
                  </TouchableOpacity>
                  <Text style={styles.feeBig}>₦{zone.fee.toLocaleString("en")}</Text>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* Add / Edit modal */}
      <Modal visible={modalOpen} transparent animationType="slide">
        <ModalOverlay style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>{editTarget ? "Edit Zone" : "Add Delivery Zone"}</Text>

            <Text style={styles.label}>ZONE NAME</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Lekki Phase 1"
              placeholderTextColor={t.placeholder}
              value={name}
              onChangeText={setName}
              autoFocus
            />

            <Text style={styles.label}>RIDER FEE (PER DELIVERY)</Text>
            <View style={styles.feeInputRow}>
              <Text style={styles.naira}>₦</Text>
              <TextInput
                style={styles.feeInput}
                placeholder="0"
                placeholderTextColor={t.placeholder}
                value={fee}
                onChangeText={setFee}
                keyboardType="number-pad"
              />
            </View>

            <TouchableOpacity
              style={[styles.primaryBtn, saving && { opacity: 0.5 }]}
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? <ActivityIndicator color={t.bg} /> : (
                <Text style={styles.primaryBtnText}>{editTarget ? "Save Changes" : "Add Zone"}</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalOpen(false)}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </ModalOverlay>
      </Modal>
    </View>
  );

  if (!isMobile) {
    return (
      <View style={styles.wrapper}>
        <OwnerSidebar active="zones" />
        {content}
      </View>
    );
  }
  return <View style={styles.root}>{content}</View>;
}
