import React, { useState, useMemo, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Modal,
} from "react-native";
import { useAuthActions } from "@convex-dev/auth/react";
import { useConvexAuth } from "convex/react";
import { useOAuthSignIn } from "../hooks/use-oauth-sign-in";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTheme, type Theme } from "../lib/theme";
import { useToast } from "../lib/toast";

type Flow = "signIn" | "signUp";
type ResetStep = "idle" | "email" | "code";

function createStyles(t: Theme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bg },
    scroll: { flexGrow: 1, justifyContent: "center", padding: 24 },
    header: { alignItems: "center", marginBottom: 40 },
    logoMark: {
      width: 56,
      height: 56,
      borderRadius: 16,
      backgroundColor: t.text,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 16,
    },
    logoLetter: { fontSize: 26, fontWeight: "800", color: t.bg },
    appName: {
      fontSize: 30,
      fontWeight: "800",
      color: t.text,
      letterSpacing: -1,
    },
    tagline: { fontSize: 14, color: t.textSecondary, marginTop: 4 },
    card: {
      backgroundColor: t.surface,
      borderRadius: 20,
      padding: 24,
      borderWidth: 1,
      borderColor: t.border,
    },
    oauthBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: 12,
      paddingVertical: 13,
      marginBottom: 10,
      backgroundColor: t.bgSecondary,
    },
    oauthBtnText: { color: t.text, fontWeight: "600", fontSize: 15 },
    divider: { flexDirection: "row", alignItems: "center", marginVertical: 18 },
    dividerLine: { flex: 1, height: 1, backgroundColor: t.border },
    dividerText: {
      marginHorizontal: 12,
      color: t.textTertiary,
      fontSize: 12,
      fontWeight: "500",
    },
    tabRow: {
      flexDirection: "row",
      marginBottom: 20,
      backgroundColor: t.bgTertiary,
      borderRadius: 10,
      padding: 3,
    },
    tab: { flex: 1, paddingVertical: 9, alignItems: "center", borderRadius: 8 },
    tabActive: {
      backgroundColor: t.bg,
      shadowColor: t.text,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.08,
      shadowRadius: 4,
      elevation: 2,
    },
    tabText: { fontSize: 14, color: t.textSecondary, fontWeight: "500" },
    tabTextActive: { color: t.text, fontWeight: "700" },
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
    input: { flex: 1, paddingVertical: 14, fontSize: 15, color: t.text },
    forgotRow: { alignItems: "flex-end", marginTop: -4, marginBottom: 16 },
    forgotText: { fontSize: 13, color: t.accent, fontWeight: "500" },
    btn: {
      backgroundColor: t.text,
      borderRadius: 12,
      paddingVertical: 15,
      alignItems: "center",
      marginTop: 4,
    },
    btnDisabled: { opacity: 0.4 },
    btnText: { color: t.bg, fontWeight: "700", fontSize: 15 },
    btnGhost: {
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: 12,
      paddingVertical: 14,
      alignItems: "center",
    },
    btnGhostText: { color: t.textSecondary, fontWeight: "500", fontSize: 15 },
    // Forgot password modal
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.6)",
      justifyContent: "flex-end",
    },
    modalCard: {
      backgroundColor: t.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      padding: 24,
      borderTopWidth: 1,
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderColor: t.border,
    },
    modalHandle: {
      width: 40,
      height: 4,
      backgroundColor: t.border,
      borderRadius: 2,
      alignSelf: "center",
      marginBottom: 24,
    },
    modalTitle: {
      fontSize: 22,
      fontWeight: "800",
      color: t.text,
      marginBottom: 6,
    },
    modalSubtitle: {
      fontSize: 14,
      color: t.textSecondary,
      marginBottom: 24,
      lineHeight: 20,
    },
    modalLabel: {
      fontSize: 11,
      fontWeight: "700",
      color: t.textSecondary,
      letterSpacing: 0.5,
      marginBottom: 8,
    },
    modalInput: {
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 14,
      fontSize: 15,
      color: t.text,
      backgroundColor: t.bgSecondary,
      marginBottom: 16,
    },
    modalBtn: {
      backgroundColor: t.text,
      borderRadius: 12,
      paddingVertical: 15,
      alignItems: "center",
    },
    modalBtnText: { color: t.bg, fontWeight: "700", fontSize: 15 },
    modalBtnDisabled: { opacity: 0.4 },
    modalCancelBtn: { alignItems: "center", paddingVertical: 14 },
    modalCancelText: {
      color: t.textSecondary,
      fontWeight: "500",
      fontSize: 14,
    },
    successBox: {
      backgroundColor: t.successLight,
      borderRadius: 12,
      padding: 16,
      marginBottom: 16,
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 10,
    },
    successText: {
      color: t.success,
      fontSize: 13,
      flex: 1,
      lineHeight: 20,
      fontWeight: "500",
    },
  });
}

export default function AuthScreen() {
  const { signIn } = useAuthActions();
  const { signInWith, isLoading: oauthLoading } = useOAuthSignIn();
  const [flow, setFlow] = useState<Flow>("signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const router = useRouter();
  const toast = useToast();
  const { isAuthenticated, isLoading } = useConvexAuth();

  // Only redirect once auth state has fully resolved (isLoading = false).
  // Without this, navigating to /auth during logout (before signOut completes)
  // would see isAuthenticated=true and immediately bounce back to the dashboard.
  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      router.replace("/");
    }
  }, [isAuthenticated, isLoading]);

  // Forgot password state
  const [resetStep, setResetStep] = useState<ResetStep>("idle");
  const [resetEmail, setResetEmail] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  const busy = loading || oauthLoading;

  // ── Email / password ──────────────────────────────────────────────────────
  async function handleEmailAuth() {
    if (!email.trim()) {
      toast.error("Please enter your email address.");
      return;
    }
    if (!password) {
      toast.error("Please enter your password.");
      return;
    }
    setLoading(true);
    try {
      await signIn("password", { email: email.trim(), password, flow });
      toast.success(
        flow === "signIn"
          ? "Welcome back!"
          : "Account created! Setting things up…",
      );
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Authentication failed";
      if (
        msg.toLowerCase().includes("invalid") ||
        msg.toLowerCase().includes("wrong")
      ) {
        toast.error("Invalid email or password. Please try again.");
      } else if (
        msg.toLowerCase().includes("already") ||
        msg.toLowerCase().includes("exists")
      ) {
        toast.error("An account with this email exists. Try signing in.");
      } else {
        toast.error(msg);
      }
    } finally {
      setLoading(false);
    }
  }

  // ── Google ────────────────────────────────────────────────────────────────
  async function handleGoogle() {
    try {
      await signInWith("google");
      toast.success("Signed in with Google!");
    } catch {
      toast.error("Google sign-in failed. Make sure pop-ups are allowed.");
    }
  }

  // ── Apple ─────────────────────────────────────────────────────────────────
  async function handleApple() {
    try {
      await signInWith("apple");
      toast.success("Signed in with Apple!");
    } catch {
      toast.error("Apple sign-in failed. Please try again.");
    }
  }

  // ── Guest ─────────────────────────────────────────────────────────────────
  async function handleAnonymous() {
    setLoading(true);
    try {
      await signIn("anonymous");
      toast.info("Continuing as guest. You can set up your account later.");
    } catch (e: unknown) {
      toast.error(
        e instanceof Error ? e.message : "Failed to continue as guest",
      );
    } finally {
      setLoading(false);
    }
  }

  // ── Forgot password — Step 1: send code ───────────────────────────────────
  async function handleSendResetCode() {
    if (!resetEmail.trim()) {
      toast.error("Please enter your email address.");
      return;
    }
    setResetLoading(true);
    try {
      await signIn("password", { email: resetEmail.trim(), flow: "reset" });
      setEmailSent(true);
      setResetStep("code");
      toast.success("Reset code sent! Check your email.");
    } catch (e: unknown) {
      // Always show generic message for security (don't reveal if email exists)
      setEmailSent(true);
      setResetStep("code");
      toast.info("If this email exists, a reset code has been sent.");
    } finally {
      setResetLoading(false);
    }
  }

  // ── Forgot password — Step 2: verify code + new password ─────────────────
  async function handleResetPassword() {
    if (!resetCode.trim()) {
      toast.error("Please enter the verification code.");
      return;
    }
    if (!newPassword) {
      toast.error("Please enter a new password.");
      return;
    }
    if (newPassword.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }
    setResetLoading(true);
    try {
      await signIn("password", {
        email: resetEmail.trim(),
        code: resetCode.trim(),
        newPassword,
        flow: "reset-verification",
      });
      toast.success("Password reset! You can now sign in.");
      closeResetModal();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Reset failed";
      if (
        msg.toLowerCase().includes("code") ||
        msg.toLowerCase().includes("invalid")
      ) {
        toast.error("Invalid or expired code. Please request a new one.");
      } else {
        toast.error(msg);
      }
    } finally {
      setResetLoading(false);
    }
  }

  function openResetModal() {
    setResetStep("email");
    setResetEmail(email); // pre-fill with whatever email is typed
    setResetCode("");
    setNewPassword("");
    setConfirmPassword("");
    setEmailSent(false);
  }

  function closeResetModal() {
    setResetStep("idle");
    setResetEmail("");
    setResetCode("");
    setNewPassword("");
    setConfirmPassword("");
    setEmailSent(false);
  }

  return (
    <>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          {/* Branding */}
          <View style={styles.header}>
            <View style={styles.logoMark}>
              <Text style={styles.logoLetter}>V</Text>
            </View>
            <Text style={styles.appName}>Velo</Text>
            <Text style={styles.tagline}>Deliver faster. Track smarter.</Text>
          </View>

          <View style={styles.card}>
            {/* Google */}
            <TouchableOpacity
              style={styles.oauthBtn}
              onPress={handleGoogle}
              disabled={busy}
            >
              <Ionicons name="logo-google" size={18} color={t.text} />
              <Text style={styles.oauthBtnText}>Continue with Google</Text>
            </TouchableOpacity>

            {/* Apple (iOS only) */}
            {Platform.OS === "ios" && (
              <TouchableOpacity
                style={styles.oauthBtn}
                onPress={handleApple}
                disabled={busy}
              >
                <Ionicons name="logo-apple" size={18} color={t.text} />
                <Text style={styles.oauthBtnText}>Continue with Apple</Text>
              </TouchableOpacity>
            )}

            <View style={styles.divider}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>OR</Text>
              <View style={styles.dividerLine} />
            </View>

            {/* Sign In / Sign Up tabs */}
            <View style={styles.tabRow}>
              <TouchableOpacity
                style={[styles.tab, flow === "signIn" && styles.tabActive]}
                onPress={() => setFlow("signIn")}
              >
                <Text
                  style={[
                    styles.tabText,
                    flow === "signIn" && styles.tabTextActive,
                  ]}
                >
                  Sign In
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.tab, flow === "signUp" && styles.tabActive]}
                onPress={() => setFlow("signUp")}
              >
                <Text
                  style={[
                    styles.tabText,
                    flow === "signUp" && styles.tabTextActive,
                  ]}
                >
                  Sign Up
                </Text>
              </TouchableOpacity>
            </View>

            {/* Email */}
            <View style={styles.inputWrapper}>
              <Ionicons
                name="mail-outline"
                size={18}
                color={t.textTertiary}
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                placeholder="Email address"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholderTextColor={t.placeholder}
              />
            </View>

            {/* Password */}
            <View style={styles.inputWrapper}>
              <Ionicons
                name="lock-closed-outline"
                size={18}
                color={t.textTertiary}
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                placeholder="Password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                placeholderTextColor={t.placeholder}
              />
            </View>

            {/* Forgot password link (sign-in only) */}
            {flow === "signIn" && (
              <TouchableOpacity
                style={styles.forgotRow}
                onPress={openResetModal}
              >
                <Text style={styles.forgotText}>Forgot password?</Text>
              </TouchableOpacity>
            )}

            {/* Submit */}
            <TouchableOpacity
              style={[styles.btn, busy && styles.btnDisabled]}
              onPress={handleEmailAuth}
              disabled={busy}
            >
              {loading ? (
                <ActivityIndicator color={t.bg} />
              ) : (
                <Text style={styles.btnText}>
                  {flow === "signIn" ? "Sign In" : "Create Account"}
                </Text>
              )}
            </TouchableOpacity>

            <View style={styles.divider}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>OR</Text>
              <View style={styles.dividerLine} />
            </View>

            {/* Guest */}
            <TouchableOpacity
              style={styles.btnGhost}
              onPress={handleAnonymous}
              disabled={busy}
            >
              <Text style={styles.btnGhostText}>Continue as Guest</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* ── Forgot Password Modal ── */}
      <Modal visible={resetStep !== "idle"} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
          >
            <View style={styles.modalCard}>
              <View style={styles.modalHandle} />

              {resetStep === "email" ? (
                <>
                  <Text style={styles.modalTitle}>Reset Password</Text>
                  <Text style={styles.modalSubtitle}>
                    Enter the email address linked to your account. We'll send
                    you a verification code.
                  </Text>
                  <Text style={styles.modalLabel}>EMAIL ADDRESS</Text>
                  <TextInput
                    style={styles.modalInput}
                    placeholder="your@email.com"
                    value={resetEmail}
                    onChangeText={setResetEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoFocus
                    placeholderTextColor={t.placeholder}
                  />
                  <TouchableOpacity
                    style={[
                      styles.modalBtn,
                      resetLoading && styles.modalBtnDisabled,
                    ]}
                    onPress={handleSendResetCode}
                    disabled={resetLoading}
                  >
                    {resetLoading ? (
                      <ActivityIndicator color={t.bg} />
                    ) : (
                      <Text style={styles.modalBtnText}>Send Reset Code</Text>
                    )}
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.modalCancelBtn}
                    onPress={closeResetModal}
                  >
                    <Text style={styles.modalCancelText}>Cancel</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <Text style={styles.modalTitle}>Enter New Password</Text>
                  {emailSent && (
                    <View style={styles.successBox}>
                      <Ionicons
                        name="mail-outline"
                        size={16}
                        color={t.success}
                      />
                      <Text style={styles.successText}>
                        A reset code was sent to {resetEmail}. Check your inbox
                        and spam folder.
                      </Text>
                    </View>
                  )}
                  <Text style={styles.modalLabel}>VERIFICATION CODE</Text>
                  <TextInput
                    style={styles.modalInput}
                    placeholder="Enter code from email"
                    value={resetCode}
                    onChangeText={setResetCode}
                    autoCapitalize="none"
                    placeholderTextColor={t.placeholder}
                  />
                  <Text style={styles.modalLabel}>NEW PASSWORD</Text>
                  <TextInput
                    style={styles.modalInput}
                    placeholder="Minimum 8 characters"
                    value={newPassword}
                    onChangeText={setNewPassword}
                    secureTextEntry
                    placeholderTextColor={t.placeholder}
                  />
                  <Text style={styles.modalLabel}>CONFIRM PASSWORD</Text>
                  <TextInput
                    style={styles.modalInput}
                    placeholder="Repeat new password"
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    secureTextEntry
                    placeholderTextColor={t.placeholder}
                  />
                  <TouchableOpacity
                    style={[
                      styles.modalBtn,
                      resetLoading && styles.modalBtnDisabled,
                    ]}
                    onPress={handleResetPassword}
                    disabled={resetLoading}
                  >
                    {resetLoading ? (
                      <ActivityIndicator color={t.bg} />
                    ) : (
                      <Text style={styles.modalBtnText}>Reset Password</Text>
                    )}
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.modalCancelBtn}
                    onPress={() => setResetStep("email")}
                  >
                    <Text style={styles.modalCancelText}>← Back</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </>
  );
}
