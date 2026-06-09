import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useColorScheme, useWindowDimensions, View, ActivityIndicator } from "react-native";
import { useRoleGuard } from "../../lib/useRoleGuard";

export default function OwnerLayout() {
  const scheme = useColorScheme();
  const isDark = scheme === "dark";
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const ready = useRoleGuard("owner");

  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: isDark ? "#000000" : "#FFFFFF", justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color={isDark ? "#FFFFFF" : "#000000"} />
      </View>
    );
  }

  const tabBarStyle = isMobile
    ? {
        backgroundColor: isDark ? "#000000" : "#FFFFFF",
        borderTopColor: isDark ? "#1E1E1E" : "#E8EAED",
        borderTopWidth: 1,
        height: 60,
        paddingBottom: 8,
      }
    : { display: "none" as const }; // desktop uses sidebar in each screen

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle,
        tabBarActiveTintColor: isDark ? "#FFFFFF" : "#000000",
        tabBarInactiveTintColor: isDark ? "#4B5563" : "#9CA3AF",
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: "Dashboard",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "grid" : "grid-outline"} size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="new-trip"
        options={{
          title: "Dispatch",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "send" : "send-outline"} size={20} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="riders"
        options={{
          title: "Riders",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "bicycle" : "bicycle-outline"} size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="tracking"
        options={{
          title: "Tracking",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "location" : "location-outline"} size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="reports"
        options={{
          title: "Reports",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "bar-chart" : "bar-chart-outline"} size={22} color={color} />
          ),
        }}
      />
      {/* Accessible via router.push but hidden from tab bar */}
      <Tabs.Screen name="active-trips" options={{ href: null }} />
      <Tabs.Screen name="customers" options={{ href: null }} />
      <Tabs.Screen name="payments" options={{ href: null }} />
      <Tabs.Screen name="profile" options={{ href: null }} />
      <Tabs.Screen name="profile-detail" options={{ href: null }} />
      <Tabs.Screen name="notifications" options={{ href: null }} />
      <Tabs.Screen name="zones" options={{ href: null }} />
      <Tabs.Screen name="plans" options={{ href: null }} />
    </Tabs>
  );
}
