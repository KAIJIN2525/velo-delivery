import { internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";

// Termii base host. Defaults to the current v3 host; override via env if needed.
const TERMII_BASE = process.env.TERMII_BASE_URL || "https://v3.api.termii.com";

/**
 * Normalise a Nigerian phone number to intl MSISDN (digits only, no +).
 * Returns null if it doesn't look usable.
 *   08012345678 -> 2348012345678   |   8012345678 -> 2348012345678
 */
export function toNgMsisdn(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let d = raw.replace(/[^0-9]/g, "");
  if (!d) return null;
  if (d.startsWith("0")) d = "234" + d.slice(1);
  else if (d.length === 10) d = "234" + d;
  if (d.length < 11) return null;
  return d;
}

/**
 * Fire-and-forget SMS. Call from any mutation/action ctx — it schedules the
 * actual send so the triggering write never blocks on (or fails because of) SMS.
 * No-ops silently when the phone is unusable.
 */
export async function scheduleSms(
  ctx: any,
  rawPhone: string | null | undefined,
  message: string
): Promise<void> {
  const to = toNgMsisdn(rawPhone);
  if (!to) return;
  await ctx.scheduler.runAfter(0, internal.sms.send, { to, message });
}

/** Sends a single SMS via Termii. Never throws — logs and returns on failure. */
export const send = internalAction({
  args: { to: v.string(), message: v.string() },
  returns: v.null(),
  handler: async (_ctx, { to, message }) => {
    const apiKey = process.env.TERMII_API_KEY;
    if (!apiKey) {
      console.warn(`[sms] TERMII_API_KEY not set — skipped SMS to ${to}`);
      return null;
    }
    const from = process.env.TERMII_SENDER_ID || "Velo";
    try {
      const res = await fetch(`${TERMII_BASE}/api/sms/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to,
          from,
          sms: message,
          type: "plain",
          channel: "generic",
          api_key: apiKey,
        }),
      });
      const data = (await res.json().catch(() => null)) as any;
      if (!res.ok) {
        console.error(`[sms] Termii failed (${res.status}):`, data?.message ?? "unknown error");
      }
    } catch (e) {
      console.error("[sms] Termii request error:", e);
    }
    return null;
  },
});
