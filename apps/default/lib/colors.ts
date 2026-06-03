// Core palette — use useTheme() from lib/theme.ts for dark-mode-aware colors
export const COLORS = {
  black: "#000000",
  white: "#FFFFFF",
  border: "#E8EAED",
  secondaryText: "#64748B",
  hover: "#F3F4F6",
  cream: "#F8F9FA",
  parchment: "#F3F4F6",
  offWhite: "#F8F9FA",
  green: "#16A34A",
  yellow: "#D97706",
  red: "#DC2626",
  blue: "#2563EB",
} as const;

export const STATUS_COLORS = {
  available: "#16A34A",
  busy: "#D97706",
  offline: "#9CA3AF",
  pending: "#9CA3AF",
  assigned: "#2563EB",
  picked_up: "#D97706",
  in_transit: "#EA580C",
  delivered: "#16A34A",
  cancelled: "#DC2626",
} as const;

export const STATUS_LABELS = {
  pending: "Pending",
  assigned: "Assigned",
  picked_up: "Picked Up",
  in_transit: "In Transit",
  delivered: "Delivered",
  cancelled: "Cancelled",
  available: "Available",
  busy: "Busy",
  offline: "Offline",
} as const;
