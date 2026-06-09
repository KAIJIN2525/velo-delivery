import { useEffect } from "react";
import { useRouter } from "expo-router";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";

export type Role = "owner" | "rider" | "customer";

// Each role's landing route MUST be a path that's unique across the route groups
// (or, for "customer", one that resolves to the customer group first) so a guard
// redirect can never bounce back into the wrong group and loop.
const HOME: Record<Role, string> = {
  owner: "/(owner)/dashboard",     // /dashboard — unique to owner
  rider: "/(rider)/home",          // /home — unique to rider
  customer: "/(customer)/tracking", // /tracking — resolves to customer first
};

/**
 * Guards a route group against the wrong role rendering it.
 *
 * Route groups like (owner)/(rider)/(customer) are stripped from the web URL, so
 * shared screen names (profile, tracking, notifications) collide at the same path
 * (e.g. "/profile"). On a hard refresh the web router resolves that ambiguous URL
 * to whichever group is first alphabetically — (customer) — even for an owner.
 * This hook detects the mismatch and redirects to the correct role's home.
 *
 * Returns true only when the signed-in user's role matches `expected` (i.e. it's
 * safe to render this group's UI). Otherwise the caller should render a loader.
 */
export function useRoleGuard(expected: Role): boolean {
  const profile = useQuery(api.userProfiles.getMyProfile);
  const router = useRouter();

  useEffect(() => {
    if (profile === undefined) return; // still loading
    if (profile === null) {
      router.replace("/onboarding");
      return;
    }
    if (profile.role !== expected) {
      router.replace(HOME[profile.role as Role] as Parameters<typeof router.replace>[0]);
    }
  }, [profile, expected]);

  return profile?.role === expected;
}
