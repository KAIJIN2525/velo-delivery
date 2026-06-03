import { useColorScheme } from "react-native";

export const light = {
  bg: "#FFFFFF",
  bgSecondary: "#F8F9FA",
  bgTertiary: "#F3F4F6",
  surface: "#FFFFFF",
  surfaceElevated: "#FFFFFF",
  border: "#E8EAED",
  borderStrong: "#C4C7CF",
  text: "#0A0A0A",
  textSecondary: "#64748B",
  textTertiary: "#9CA3AF",
  placeholder: "#9CA3AF",
  accent: "#2563EB",
  accentLight: "#EFF6FF",
  accentText: "#2563EB",
  black: "#000000",
  white: "#FFFFFF",
  success: "#16A34A",
  successLight: "#DCFCE7",
  warning: "#D97706",
  warningLight: "#FEF3C7",
  danger: "#DC2626",
  dangerLight: "#FEE2E2",
  orange: "#EA580C",
  orangeLight: "#FED7AA",
  statusColors: {
    available: { bg: "#DCFCE7", text: "#16A34A" },
    busy: { bg: "#FEF3C7", text: "#D97706" },
    offline: { bg: "#F3F4F6", text: "#6B7280" },
    pending: { bg: "#F3F4F6", text: "#6B7280" },
    assigned: { bg: "#DBEAFE", text: "#2563EB" },
    picked_up: { bg: "#FEF3C7", text: "#D97706" },
    in_transit: { bg: "#FED7AA", text: "#EA580C" },
    delivered: { bg: "#DCFCE7", text: "#16A34A" },
    cancelled: { bg: "#FEE2E2", text: "#DC2626" },
  } as Record<string, { bg: string; text: string }>,
};

export const dark = {
  bg: "#000000",
  bgSecondary: "#0A0A0A",
  bgTertiary: "#111111",
  surface: "#111111",
  surfaceElevated: "#1A1A1A",
  border: "#1E1E1E",
  borderStrong: "#2D2D2D",
  text: "#FFFFFF",
  textSecondary: "#94A3B8",
  textTertiary: "#64748B",
  placeholder: "#4B5563",
  accent: "#3B82F6",
  accentLight: "#1E3A5F",
  accentText: "#60A5FA",
  black: "#000000",
  white: "#FFFFFF",
  success: "#22C55E",
  successLight: "#14532D",
  warning: "#FBBF24",
  warningLight: "#713F12",
  danger: "#F87171",
  dangerLight: "#7F1D1D",
  orange: "#FB923C",
  orangeLight: "#7C2D12",
  statusColors: {
    available: { bg: "#14532D", text: "#4ADE80" },
    busy: { bg: "#713F12", text: "#FCD34D" },
    offline: { bg: "#1F2937", text: "#9CA3AF" },
    pending: { bg: "#1F2937", text: "#9CA3AF" },
    assigned: { bg: "#1E3A5F", text: "#60A5FA" },
    picked_up: { bg: "#713F12", text: "#FCD34D" },
    in_transit: { bg: "#7C2D12", text: "#FB923C" },
    delivered: { bg: "#14532D", text: "#4ADE80" },
    cancelled: { bg: "#7F1D1D", text: "#F87171" },
  } as Record<string, { bg: string; text: string }>,
};

export type Theme = typeof light;

export function useTheme(): Theme {
  const scheme = useColorScheme();
  return scheme === "dark" ? dark : light;
}

export function statusBadge(status: string, t: Theme) {
  return t.statusColors[status] ?? t.statusColors.pending;
}
