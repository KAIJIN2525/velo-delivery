import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Authenticated, Unauthenticated, AuthLoading } from "convex/react";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { View, ActivityIndicator, useColorScheme } from "react-native";

function LoadingScreen() {
  const scheme = useColorScheme();
  const bg = scheme === "dark" ? "#000000" : "#FFFFFF";
  const color = scheme === "dark" ? "#FFFFFF" : "#000000";
  return (
    <View style={{ flex: 1, backgroundColor: bg, justifyContent: "center", alignItems: "center" }}>
      <ActivityIndicator size="large" color={color} />
    </View>
  );
}

function AuthGate() {
  const profile = useQuery(api.userProfiles.getMyProfile);
  const router = useRouter();

  useEffect(() => {
    if (profile === undefined) return;
    if (profile === null) {
      router.replace("/onboarding");
    } else if (profile.role === "owner") {
      router.replace("/(owner)/dashboard");
    } else if (profile.role === "rider") {
      router.replace("/(rider)/home");
    } else if (profile.role === "customer") {
      router.replace("/(customer)/tracking");
    }
  }, [profile]);

  return <LoadingScreen />;
}

function RedirectTo({ href }: { href: string }) {
  const router = useRouter();
  useEffect(() => {
    router.replace(href as Parameters<typeof router.replace>[0]);
  }, [href]);
  return <LoadingScreen />;
}

export default function IndexScreen() {
  return (
    <>
      <AuthLoading>
        <LoadingScreen />
      </AuthLoading>
      <Unauthenticated>
        <RedirectTo href="/auth" />
      </Unauthenticated>
      <Authenticated>
        <AuthGate />
      </Authenticated>
    </>
  );
}
