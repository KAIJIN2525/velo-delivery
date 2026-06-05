import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
  useMemo,
} from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, type Theme } from "./theme";

interface ConfirmOptions {
  title: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
}

type ConfirmFn = (opts: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn>(async () => false);

export function useConfirm() {
  return useContext(ConfirmContext);
}

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);
  const resolverRef = useRef<((v: boolean) => void) | null>(null);

  const confirm = useCallback<ConfirmFn>((options) => {
    setOpts(options);
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  const resolve = useCallback((result: boolean) => {
    resolverRef.current?.(result);
    resolverRef.current = null;
    setOpts(null);
  }, []);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        visible={!!opts}
        transparent
        animationType="fade"
        onRequestClose={() => resolve(false)}
      >
        <View style={styles.overlay}>
          <View style={styles.card}>
            <View
              style={[
                styles.iconBox,
                { backgroundColor: opts?.destructive ? t.dangerLight : t.bgTertiary },
              ]}
            >
              <Ionicons
                name={opts?.icon ?? (opts?.destructive ? "alert-circle-outline" : "help-circle-outline")}
                size={26}
                color={opts?.destructive ? t.danger : t.text}
              />
            </View>

            <Text style={styles.title}>{opts?.title}</Text>
            {opts?.message ? <Text style={styles.message}>{opts.message}</Text> : null}

            <View style={styles.row}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => resolve(false)}>
                <Text style={styles.cancelText}>{opts?.cancelText ?? "Cancel"}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.confirmBtn,
                  { backgroundColor: opts?.destructive ? t.danger : t.text },
                ]}
                onPress={() => resolve(true)}
              >
                <Text
                  style={[
                    styles.confirmText,
                    { color: opts?.destructive ? "#FFFFFF" : t.bg },
                  ]}
                >
                  {opts?.confirmText ?? "Confirm"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ConfirmContext.Provider>
  );
}

function createStyles(t: Theme) {
  return StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.6)",
      alignItems: "center",
      justifyContent: "center",
      padding: 28,
    },
    card: {
      width: "100%",
      maxWidth: 360,
      backgroundColor: t.surface,
      borderRadius: 20,
      padding: 24,
      alignItems: "center",
      borderWidth: 1,
      borderColor: t.border,
    },
    iconBox: {
      width: 52,
      height: 52,
      borderRadius: 26,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 16,
    },
    title: {
      fontSize: 18,
      fontWeight: "800",
      color: t.text,
      textAlign: "center",
      marginBottom: 6,
    },
    message: {
      fontSize: 14,
      color: t.textSecondary,
      textAlign: "center",
      lineHeight: 20,
      marginBottom: 22,
    },
    row: {
      flexDirection: "row",
      gap: 10,
      width: "100%",
      marginTop: 4,
    },
    cancelBtn: {
      flex: 1,
      borderRadius: 12,
      paddingVertical: 14,
      alignItems: "center",
      backgroundColor: t.bgTertiary,
      borderWidth: 1,
      borderColor: t.border,
    },
    cancelText: { color: t.text, fontWeight: "600", fontSize: 15 },
    confirmBtn: {
      flex: 1,
      borderRadius: 12,
      paddingVertical: 14,
      alignItems: "center",
    },
    confirmText: { fontWeight: "700", fontSize: 15 },
  });
}
