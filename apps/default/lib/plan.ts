// Helpers for the free/Business tier paywall.
//
// Backend gating throws errors whose message starts with "UPGRADE_REQUIRED:".
// The client uses these to detect that case and route the owner to the Plans screen.

import { useConfirm } from "./confirm";
import { useRouter } from "expo-router";

const TAG = "UPGRADE_REQUIRED:";

/** True when an error is a plan-limit / paywall error from the backend. */
export function isUpgradeError(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : String(e ?? "");
  return msg.includes(TAG);
}

/** The human-readable message with the UPGRADE_REQUIRED tag stripped. */
export function cleanMessage(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e ?? "");
  const i = msg.indexOf(TAG);
  if (i === -1) return msg;
  return msg.slice(i + TAG.length).trim();
}

/**
 * Returns a handler that, given a caught error, shows an upgrade popup and routes
 * to the Plans screen when it's a paywall error. Returns true if it handled the
 * error (so the caller can skip its own toast); false otherwise.
 */
export function usePaywall() {
  const confirm = useConfirm();
  const router = useRouter();
  return async function handlePaywall(e: unknown): Promise<boolean> {
    if (!isUpgradeError(e)) return false;
    const ok = await confirm({
      title: "Upgrade to Business",
      message: cleanMessage(e),
      confirmText: "View Plans",
      icon: "rocket-outline",
    });
    if (ok) router.push("/(owner)/plans");
    return true;
  };
}
