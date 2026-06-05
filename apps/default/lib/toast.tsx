import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
} from "react";
import { Animated, Text, View, StyleSheet, Platform } from "react-native";
import { Ionicons } from "@expo/vector-icons";

type ToastType = "success" | "error" | "info" | "warning";

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

interface ToastContextValue {
  show: (message: string, type?: ToastType) => void;
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue>({
  show: () => {},
  success: () => {},
  error: () => {},
  info: () => {},
});

export function useToast() {
  return useContext(ToastContext);
}

const TOAST_COLORS: Record<ToastType, { bg: string; icon: keyof typeof Ionicons.glyphMap }> = {
  success: { bg: "#16A34A", icon: "checkmark-circle" },
  error:   { bg: "#DC2626", icon: "alert-circle" },
  info:    { bg: "#2563EB", icon: "information-circle" },
  warning: { bg: "#D97706", icon: "warning" },
};

function ToastBubble({ item, onDone }: { item: ToastItem; onDone: () => void }) {
  const anim = useRef(new Animated.Value(0)).current;
  const config = TOAST_COLORS[item.type];

  const native = Platform.OS !== "web";
  React.useEffect(() => {
    Animated.sequence([
      Animated.spring(anim, { toValue: 1, useNativeDriver: native, bounciness: 6 }),
      Animated.delay(2600),
      Animated.timing(anim, { toValue: 0, duration: 250, useNativeDriver: native }),
    ]).start(onDone);
  }, []);

  return (
    <Animated.View
      style={[
        styles.bubble,
        { backgroundColor: config.bg },
        {
          opacity: anim,
          transform: [
            {
              translateY: anim.interpolate({
                inputRange: [0, 1],
                outputRange: [-12, 0],
              }),
            },
          ],
        },
      ]}
    >
      <Ionicons name={config.icon} size={18} color="#FFFFFF" />
      <Text style={styles.text} numberOfLines={2}>{item.message}</Text>
    </Animated.View>
  );
}

let _idCounter = 0;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const show = useCallback((message: string, type: ToastType = "success") => {
    const id = ++_idCounter;
    setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
  }, []);

  const success = useCallback((m: string) => show(m, "success"), [show]);
  const error   = useCallback((m: string) => show(m, "error"),   [show]);
  const info    = useCallback((m: string) => show(m, "info"),    [show]);

  const remove = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ show, success, error, info }}>
      {children}
      <View style={styles.container} pointerEvents="none">
        {toasts.map((t) => (
          <ToastBubble key={t.id} item={t} onDone={() => remove(t.id)} />
        ))}
      </View>
    </ToastContext.Provider>
  );
}

const TOP_OFFSET = Platform.OS === "ios" ? 60 : 48;

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: TOP_OFFSET,
    left: 16,
    right: 16,
    zIndex: 9999,
    gap: 8,
  },
  bubble: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
  },
  text: {
    color: "#FFFFFF",
    fontWeight: "600",
    fontSize: 14,
    flex: 1,
    lineHeight: 19,
  },
});
