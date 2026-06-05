import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTheme, type Theme } from "../lib/theme";
import { useToast } from "../lib/toast";

type Role = "owner" | "rider" | "customer";
type VehicleType = "bike" | "scooter" | "car" | "van";

const ROLES = [
  {
    key: "owner" as Role,
    label: "Business Owner",
    desc: "Manage riders, dispatch trips & view reports",
    icon: "briefcase" as const,
  },
  {
    key: "rider" as Role,
    label: "Rider",
    desc: "Accept and complete delivery trips",
    icon: "bicycle" as const,
  },
  {
    key: "customer" as Role,
    label: "Customer",
    desc: "Place orders and track your deliveries",
    icon: "cube-outline" as const,
  },
];

const VEHICLES: { key: VehicleType; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: "bike", label: "Bicycle", icon: "bicycle" },
  { key: "scooter", label: "Scooter", icon: "bicycle" },
  { key: "car", label: "Car", icon: "car-outline" },
  { key: "van", label: "Van", icon: "bus-outline" },
];

function createStyles(t: Theme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bg },
    scroll: { paddingHorizontal: 24, paddingTop: 60, paddingBottom: 40 },
    stepIndicator: { flexDirection: "row", gap: 6, marginBottom: 36 },
    stepDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: t.border },
    stepDotActive: { width: 20, backgroundColor: t.text },
    heading: { fontSize: 26, fontWeight: "800", color: t.text, letterSpacing: -0.5, marginBottom: 6 },
    subheading: { fontSize: 15, color: t.textSecondary, marginBottom: 32 },
    roleCard: {
      flexDirection: "row",
      alignItems: "center",
      padding: 18,
      borderRadius: 16,
      borderWidth: 1.5,
      borderColor: t.border,
      marginBottom: 12,
      backgroundColor: t.surface,
      gap: 14,
    },
    roleCardActive: { borderColor: t.text, backgroundColor: t.bgTertiary },
    roleIconBox: {
      width: 44,
      height: 44,
      borderRadius: 12,
      backgroundColor: t.bgTertiary,
      alignItems: "center",
      justifyContent: "center",
    },
    roleIconBoxActive: { backgroundColor: t.text },
    roleLabel: { fontSize: 15, fontWeight: "700", color: t.text },
    roleDesc: { fontSize: 13, color: t.textSecondary, marginTop: 2 },
    radioOuter: {
      width: 20,
      height: 20,
      borderRadius: 10,
      borderWidth: 2,
      borderColor: t.border,
      alignItems: "center",
      justifyContent: "center",
    },
    radioOuterActive: { borderColor: t.text },
    radioInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: t.text },
    btn: {
      backgroundColor: t.text,
      borderRadius: 14,
      paddingVertical: 16,
      alignItems: "center",
      marginTop: 8,
    },
    btnDisabled: { opacity: 0.3 },
    btnText: { color: t.bg, fontWeight: "700", fontSize: 16 },
    backBtn: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 28 },
    backText: { color: t.text, fontSize: 15, fontWeight: "500" },
    label: { fontSize: 13, fontWeight: "700", color: t.text, marginBottom: 8, marginTop: 8, letterSpacing: 0.3 },
    inputWrapper: {
      flexDirection: "row",
      alignItems: "center",
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      marginBottom: 12,
      backgroundColor: t.bgSecondary,
    },
    inputIcon: { marginRight: 10 },
    input: {
      flex: 1,
      paddingVertical: 14,
      fontSize: 15,
      color: t.text,
    },
    vehicleRow: { flexDirection: "row", gap: 8, marginBottom: 16 },
    vehicleBtn: {
      flex: 1,
      alignItems: "center",
      paddingVertical: 14,
      borderRadius: 12,
      borderWidth: 1.5,
      borderColor: t.border,
      backgroundColor: t.surface,
      gap: 4,
    },
    vehicleBtnActive: { borderColor: t.text, backgroundColor: t.bgTertiary },
    vehicleLabel: { fontSize: 11, color: t.textSecondary, fontWeight: "500" },
    vehicleLabelActive: { color: t.text, fontWeight: "700" },
    inviteHint: {
      fontSize: 12,
      color: t.textSecondary,
      marginBottom: 10,
      marginTop: -4,
      lineHeight: 18,
    },
    invitePreview: {
      borderRadius: 10,
      padding: 12,
      marginBottom: 10,
      marginTop: -4,
      gap: 4,
    },
    invitePreviewValid: { backgroundColor: t.successLight },
    invitePreviewInvalid: { backgroundColor: t.dangerLight },
    invitePreviewRow: { flexDirection: "row" as const, alignItems: "center", gap: 6 },
    invitePreviewText: { fontSize: 12, fontWeight: "600", lineHeight: 18 },
    invitePreviewTextValid: { color: t.success },
    invitePreviewTextInvalid: { color: t.danger },
    inviteExpiry: { fontSize: 11, color: t.textTertiary, marginTop: 2 },
  });
}

export default function OnboardingScreen() {
  const createProfile = useMutation(api.userProfiles.createProfile);
  const router = useRouter();
  const toast = useToast();
  const [step, setStep] = useState<"role" | "details">("role");
  const [role, setRole] = useState<Role | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [vehicleType, setVehicleType] = useState<VehicleType>("bike");
  const [licensePlate, setLicensePlate] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  // Live invite preview — must be declared after inviteCode state
  const inviteLookup = useQuery(
    api.fleet.lookupInvite,
    inviteCode.trim().length >= 4 ? { code: inviteCode.trim().toUpperCase() } : "skip"
  );
  const [loading, setLoading] = useState(false);
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);

  async function handleSubmit() {
    if (!role || !name.trim()) { toast.error("Please enter your full name."); return; }
    if (!phone.trim())         { toast.error("Please enter your phone number."); return; }
    if (role === "rider" && !licensePlate.trim()) {
      toast.error("Please enter your vehicle license plate.");
      return;
    }
    if (role === "rider" && !inviteCode.trim()) {
      toast.error("Riders need an invite code from a business owner.");
      return;
    }
    setLoading(true);
    try {
      await createProfile({
        role,
        name: name.trim(),
        phone: phone.trim(),
        ...(role === "rider" && {
          vehicleType,
          licensePlate: licensePlate.trim(),
          inviteCode: inviteCode.trim().toUpperCase(),
        }),
      });
      const roleLabel = role === "owner" ? "Business Owner" : role === "rider" ? "Rider" : "Customer";
      toast.success(`Welcome to Velo, ${name.split(" ")[0]}! Setting up your ${roleLabel} account…`);
      router.replace("/");
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to create profile";
      if (msg.toLowerCase().includes("invite") || msg.toLowerCase().includes("code")) {
        toast.error("Invalid invite code. Ask your fleet owner for a new one.");
      } else {
        toast.error(msg);
      }
    } finally {
      setLoading(false);
    }
  }

  if (step === "role") {
    return (
      <View style={[styles.container, { paddingHorizontal: 24, paddingTop: 60 }]}>
        <View style={styles.stepIndicator}>
          <View style={[styles.stepDot, styles.stepDotActive]} />
          <View style={styles.stepDot} />
        </View>
        <Text style={styles.heading}>Choose Your Role</Text>
        <Text style={styles.subheading}>How will you use Velo?</Text>
        {ROLES.map((r) => {
          const isActive = role === r.key;
          return (
            <TouchableOpacity
              key={r.key}
              style={[styles.roleCard, isActive && styles.roleCardActive]}
              onPress={() => setRole(r.key)}
            >
              <View style={[styles.roleIconBox, isActive && styles.roleIconBoxActive]}>
                <Ionicons
                  name={r.icon}
                  size={20}
                  color={isActive ? t.bg : t.textSecondary}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.roleLabel}>{r.label}</Text>
                <Text style={styles.roleDesc}>{r.desc}</Text>
              </View>
              <View style={[styles.radioOuter, isActive && styles.radioOuterActive]}>
                {isActive && <View style={styles.radioInner} />}
              </View>
            </TouchableOpacity>
          );
        })}
        <TouchableOpacity
          style={[styles.btn, !role && styles.btnDisabled]}
          disabled={!role}
          onPress={() => setStep("details")}
        >
          <Text style={styles.btnText}>Continue</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
      <View style={styles.stepIndicator}>
        <View style={styles.stepDot} />
        <View style={[styles.stepDot, styles.stepDotActive]} />
      </View>
      <TouchableOpacity onPress={() => setStep("role")} style={styles.backBtn}>
        <Ionicons name="chevron-back" size={18} color={t.text} />
        <Text style={styles.backText}>Back</Text>
      </TouchableOpacity>
      <Text style={styles.heading}>Your Details</Text>
      <Text style={styles.subheading}>Tell us about yourself</Text>

      <View style={styles.inputWrapper}>
        <Ionicons name="person-outline" size={18} color={t.textTertiary} style={styles.inputIcon} />
        <TextInput
          style={styles.input}
          placeholder="Full Name"
          value={name}
          onChangeText={setName}
          placeholderTextColor={t.placeholder}
        />
      </View>
      <View style={styles.inputWrapper}>
        <Ionicons name="call-outline" size={18} color={t.textTertiary} style={styles.inputIcon} />
        <TextInput
          style={styles.input}
          placeholder="Phone Number"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          placeholderTextColor={t.placeholder}
        />
      </View>

      {role === "rider" && (
        <>
          <Text style={styles.label}>VEHICLE TYPE</Text>
          <View style={styles.vehicleRow}>
            {VEHICLES.map((v) => (
              <TouchableOpacity
                key={v.key}
                style={[styles.vehicleBtn, vehicleType === v.key && styles.vehicleBtnActive]}
                onPress={() => setVehicleType(v.key)}
              >
                <Ionicons
                  name={v.icon}
                  size={20}
                  color={vehicleType === v.key ? t.text : t.textSecondary}
                />
                <Text style={[styles.vehicleLabel, vehicleType === v.key && styles.vehicleLabelActive]}>
                  {v.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={styles.inputWrapper}>
            <Ionicons name="card-outline" size={18} color={t.textTertiary} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="License Plate"
              value={licensePlate}
              onChangeText={setLicensePlate}
              autoCapitalize="characters"
              placeholderTextColor={t.placeholder}
            />
          </View>
          <Text style={styles.label}>FLEET INVITE CODE</Text>
          <View style={styles.inputWrapper}>
            <Ionicons name="key-outline" size={18} color={t.textTertiary} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="6-digit code from your owner"
              value={inviteCode}
              onChangeText={setInviteCode}
              autoCapitalize="characters"
              maxLength={6}
              placeholderTextColor={t.placeholder}
            />
          </View>

          {/* Live invite preview */}
          {inviteCode.trim().length >= 4 && inviteLookup && (
            inviteLookup.valid ? (
              <View style={[styles.invitePreview, styles.invitePreviewValid]}>
                <View style={styles.invitePreviewRow}>
                  <Ionicons name="checkmark-circle" size={14} color={t.success} />
                  <Text style={[styles.invitePreviewText, styles.invitePreviewTextValid]}>
                    Fleet: {inviteLookup.ownerName ?? "Verified Owner"}
                  </Text>
                </View>
                {inviteLookup.inviteeName && (
                  <View style={styles.invitePreviewRow}>
                    <Ionicons name="person-circle-outline" size={14} color={t.success} />
                    <Text style={[styles.invitePreviewText, styles.invitePreviewTextValid]}>
                      For: {inviteLookup.inviteeName}
                      {inviteLookup.inviteeName.toLowerCase() !== name.toLowerCase().split(" ")[0].toLowerCase()
                        && name.trim().length > 0
                        ? " (confirm this invite is for you)"
                        : ""}
                    </Text>
                  </View>
                )}
                {inviteLookup.minutesLeft !== undefined && (
                  <Text style={styles.inviteExpiry}>
                    ⏰ Expires in {inviteLookup.minutesLeft < 60
                      ? `${inviteLookup.minutesLeft} minutes`
                      : `${Math.floor(inviteLookup.minutesLeft / 60)}h ${inviteLookup.minutesLeft % 60}m`}
                  </Text>
                )}
              </View>
            ) : (
              <View style={[styles.invitePreview, styles.invitePreviewInvalid]}>
                <View style={styles.invitePreviewRow}>
                  <Ionicons name="close-circle" size={14} color={t.danger} />
                  <Text style={[styles.invitePreviewText, styles.invitePreviewTextInvalid]}>
                    {inviteLookup.expired
                      ? "This code has expired — ask for a new one."
                      : "Invalid code — check with your fleet owner."}
                  </Text>
                </View>
              </View>
            )
          )}

          {inviteCode.trim().length < 4 && (
            <Text style={styles.inviteHint}>
              Ask the business owner to generate a code from their Riders screen. Codes expire after 4 hours.
            </Text>
          )}
        </>
      )}

      <TouchableOpacity
        style={[styles.btn, loading && styles.btnDisabled]}
        onPress={handleSubmit}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color={t.bg} />
        ) : (
          <Text style={styles.btnText}>Complete Setup</Text>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
}
