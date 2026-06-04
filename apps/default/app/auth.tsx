import React, { useState, useMemo } from "react";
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
} from "react-native";
import { useAuthActions } from "@convex-dev/auth/react";
import { useOAuthSignIn } from "../hooks/use-oauth-sign-in";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTheme, type Theme } from "../lib/theme";
import { useToast } from "../lib/toast";

type Flow = "signIn" | "signUp";

function createStyles(t: Theme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bg },
    scroll: { flexGrow: 1, justifyContent: "center", padding: 24 },
    header: { alignItems: "center", marginBottom: 40 },
    logoMark: {
      width: 56, height: 56, borderRadius: 16,
      backgroundColor: t.text, alignItems: "center",
      justifyContent: "center", marginBottom: 16,
    },
    logoLetter: { fontSize: 26, fontWeight: "800", color: t.bg },
    appName: { fontSize: 30, fontWeight: "800", color: t.text, letterSpacing: -1 },
    tagline: { fontSize: 14, color: t.textSecondary, marginTop: 4, letterSpacing: 0.1 },
    card: {
      backgroundColor: t.surface, borderRadius: 20,
      padding: 24, borderWidth: 1, borderColor: t.border,
    },
    oauthBtn: {
      flexDirection: "row", alignItems: "center", justifyContent: "center",
      gap: 10, borderWidth: 1, borderColor: t.border, borderRadius: 12,
      paddingVertical: 13, marginBottom: 10, backgroundColor: t.bgSecondary,
    },
    oauthBtnText: { color: t.text, fontWeight: "600", fontSize: 15 },
    divider: { flexDirection: "row", alignItems: "center", marginVertical: 18 },
    dividerLine: { flex: 1, height: 1, backgroundColor: t.border },
    dividerText: {
      marginHorizontal: 12, color: t.textTertiary,
      fontSize: 12, fontWeight: "500",
    },
    tabRow: {
      flexDirection: "row", marginBottom: 20,
      backgroundColor: t.bgTertiary, borderRadius: 10, padding: 3,
    },
    tab: { flex: 1, paddingVertical: 9, alignItems: "center", borderRadius: 8 },
    tabActive: {
      backgroundColor: t.bg,
      shadowColor: t.text, shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.08, shadowRadius: 4, elevation: 2,
    },
    tabText: { fontSize: 14, color: t.textSecondary, fontWeight: "500" },
    tabTextActive: { color: t.text, fontWeight: "700" },
    inputWrapper: {
      flexDirection: "row", alignItems: "center",
      borderWidth: 1, borderColor: t.border, borderRadius: 12,
      paddingHorizontal: 14, marginBottom: 12, backgroundColor: t.bgSecondary,
    },
    inputIcon: { marginRight: 10 },
    input: { flex: 1, paddingVertical: 14, fontSize: 15, color: t.text },
    btn: {
      backgroundColor: t.text, borderRadius: 12,
      paddingVertical: 15, alignItems: "center", marginTop: 4,
    },
    btnDisabled: { opacity: 0.4 },
    btnText: { color: t.bg, fontWeight: "700", fontSize: 15 },
    btnGhost: {
      borderWidth: 1, borderColor: t.border, borderRadius: 12,
      paddingVertical: 14, alignItems: "center",
    },
    btnGhostText: { color: t.textSecondary, fontWeight: "500", fontSize: 15 },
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

  const busy = loading || oauthLoading;

  async function handleEmailAuth() {
    if (!email.trim()) { toast.error("Please enter your email address."); return; }
    if (!password)     { toast.error("Please enter your password."); return; }

    setLoading(true);
    try {
      await signIn("password", { email: email.trim(), password, flow });
      toast.success(flow === "signIn" ? "Welcome back! Signing you in…" : "Account created! Setting things up…");
      router.replace("/");
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Authentication failed";
      if (msg.toLowerCase().includes("invalid") || msg.toLowerCase().includes("wrong")) {
        toast.error("Invalid email or password. Please try again.");
      } else if (msg.toLowerCase().includes("already") || msg.toLowerCase().includes("exists")) {
        toast.error("An account with this email already exists. Try signing in.");
      } else {
        toast.error(msg);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogle() {
    try {
      await signInWith("google");
      toast.success("Signed in with Google!");
      router.replace("/");
    } catch {
      toast.error("Google sign-in failed. Please try again.");
    }
  }

  async function handleApple() {
    try {
      await signInWith("apple");
      toast.success("Signed in with Apple!");
      router.replace("/");
    } catch {
      toast.error("Apple sign-in failed. Please try again.");
    }
  }

  async function handleAnonymous() {
    setLoading(true);
    try {
      await signIn("anonymous");
      toast.info("Continuing as guest. You can set up your account later.");
      router.replace("/");
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to sign in as guest");
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* Branding */}
        <View style={styles.header}>
          <View style={styles.logoMark}>
            <Text style={styles.logoLetter}>V</Text>
          </View>
          <Text style={styles.appName}>Velo</Text>
          <Text style={styles.tagline}>Deliver faster. Track smarter.</Text>
        </View>

        <View style={styles.card}>
          {/* OAuth */}
          <TouchableOpacity style={styles.oauthBtn} onPress={handleGoogle} disabled={busy}>
            <Ionicons name="logo-google" size={18} color={t.text} />
            <Text style={styles.oauthBtnText}>Continue with Google</Text>
          </TouchableOpacity>
          {Platform.OS === "ios" && (
            <TouchableOpacity style={styles.oauthBtn} onPress={handleApple} disabled={busy}>
              <Ionicons name="logo-apple" size={18} color={t.text} />
              <Text style={styles.oauthBtnText}>Continue with Apple</Text>
            </TouchableOpacity>
          )}

          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>OR</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Sign In / Sign Up toggle */}
          <View style={styles.tabRow}>
            <TouchableOpacity
              style={[styles.tab, flow === "signIn" && styles.tabActive]}
              onPress={() => setFlow("signIn")}
            >
              <Text style={[styles.tabText, flow === "signIn" && styles.tabTextActive]}>Sign In</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tab, flow === "signUp" && styles.tabActive]}
              onPress={() => setFlow("signUp")}
            >
              <Text style={[styles.tabText, flow === "signUp" && styles.tabTextActive]}>Sign Up</Text>
            </TouchableOpacity>
          </View>

          {/* Email input */}
          <View style={styles.inputWrapper}>
            <Ionicons name="mail-outline" size={18} color={t.textTertiary} style={styles.inputIcon} />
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

          {/* Password input */}
          <View style={styles.inputWrapper}>
            <Ionicons name="lock-closed-outline" size={18} color={t.textTertiary} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholderTextColor={t.placeholder}
            />
          </View>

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
          <TouchableOpacity style={styles.btnGhost} onPress={handleAnonymous} disabled={busy}>
            <Text style={styles.btnGhostText}>Continue as Guest</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
