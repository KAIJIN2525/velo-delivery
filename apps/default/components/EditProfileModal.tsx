import React, { useState, useEffect, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, type Theme } from "../lib/theme";
import { useToast } from "../lib/toast";
import ModalOverlay from "./ModalOverlay";

function createStyles(t: Theme) {
  return StyleSheet.create({
    overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
    card: {
      backgroundColor: t.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      padding: 24,
      borderTopWidth: 1,
      borderColor: t.border,
    },
    handle: { width: 40, height: 4, backgroundColor: t.border, borderRadius: 2, alignSelf: "center", marginBottom: 18 },
    headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
    title: { fontSize: 18, fontWeight: "800", color: t.text },
    closeBtn: {
      width: 32, height: 32, borderRadius: 16, backgroundColor: t.bgTertiary,
      alignItems: "center", justifyContent: "center",
    },
    label: { fontSize: 11, fontWeight: "700", color: t.textSecondary, letterSpacing: 0.4, marginBottom: 8 },
    input: {
      borderWidth: 1, borderColor: t.border, borderRadius: 12,
      paddingHorizontal: 14, paddingVertical: 14, fontSize: 15, color: t.text,
      backgroundColor: t.bgSecondary, marginBottom: 16,
    },
    saveBtn: { backgroundColor: t.text, borderRadius: 12, paddingVertical: 15, alignItems: "center", marginTop: 4 },
    saveBtnText: { color: t.bg, fontWeight: "700", fontSize: 15 },
  });
}

export default function EditProfileModal({
  visible,
  onClose,
  initialName,
  initialPhone,
}: {
  visible: boolean;
  onClose: () => void;
  initialName: string;
  initialPhone: string;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const toast = useToast();
  const updateProfile = useMutation(api.userProfiles.updateMyProfile);

  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [saving, setSaving] = useState(false);

  // Re-seed fields each time the sheet opens.
  useEffect(() => {
    if (visible) {
      setName(initialName);
      setPhone(initialPhone);
    }
  }, [visible, initialName, initialPhone]);

  async function save() {
    if (!name.trim()) {
      toast.error("Name can't be empty.");
      return;
    }
    setSaving(true);
    try {
      await updateProfile({ name: name.trim(), phone: phone.trim() });
      toast.success("Profile updated.");
      onClose();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Couldn't update profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <ModalOverlay style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.handle} />
          <View style={styles.headerRow}>
            <Text style={styles.title}>Edit Profile</Text>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <Ionicons name="close" size={18} color={t.text} />
            </TouchableOpacity>
          </View>

          <Text style={styles.label}>FULL NAME</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="Your name"
            placeholderTextColor={t.placeholder}
          />

          <Text style={styles.label}>PHONE</Text>
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            placeholder="Phone number"
            placeholderTextColor={t.placeholder}
            keyboardType="phone-pad"
          />

          <TouchableOpacity style={[styles.saveBtn, saving && { opacity: 0.6 }]} onPress={save} disabled={saving}>
            {saving ? <ActivityIndicator color={t.bg} /> : <Text style={styles.saveBtnText}>Save Changes</Text>}
          </TouchableOpacity>
        </View>
      </ModalOverlay>
    </Modal>
  );
}
