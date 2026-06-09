import { Linking } from "react-native";

/**
 * Normalise a Nigerian phone number to WhatsApp's international format (digits only,
 * no leading + or zeros). Returns null if it doesn't look like a usable number.
 *
 *   08012345678   -> 2348012345678
 *   8012345678    -> 2348012345678
 *   +2348012345678 -> 2348012345678
 *   2348012345678 -> 2348012345678
 */
export function toWhatsAppNumber(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let digits = raw.replace(/[^0-9]/g, "");
  if (!digits) return null;

  // Strip a leading 0 (local format) -> add country code
  if (digits.startsWith("0")) digits = "234" + digits.slice(1);
  // Bare 10-digit subscriber number (e.g. 8012345678) -> add country code
  else if (digits.length === 10) digits = "234" + digits;
  // Already has 234 -> leave as-is

  // A valid NG mobile in intl form is 234 + 10 digits = 13 digits
  if (digits.length < 11) return null;
  return digits;
}

export type TripStatus =
  | "pending"
  | "assigned"
  | "picked_up"
  | "in_transit"
  | "delivered"
  | "cancelled";

/** A friendly, status-aware update the owner can send the customer. */
export function statusMessage(opts: {
  status: string;
  customerName?: string | null;
  riderName?: string | null;
  dropoffAddress?: string | null;
}): string {
  const hi = opts.customerName ? `Hi ${opts.customerName}, ` : "Hi, ";
  const rider = opts.riderName ? ` ${opts.riderName}` : " your rider";
  const dest = opts.dropoffAddress ? ` to ${opts.dropoffAddress}` : "";

  switch (opts.status) {
    case "pending":
      return `${hi}we've received your delivery and are assigning a rider now. We'll keep you posted. — Velo`;
    case "assigned":
      return `${hi}${rider} has been assigned to your delivery and will be heading to pick up shortly. — Velo`;
    case "picked_up":
      return `${hi}your package has been picked up by${rider} and is on the way${dest}. — Velo`;
    case "in_transit":
      return `${hi}${rider} is on the way${dest} with your delivery right now. — Velo`;
    case "delivered":
      return `${hi}your delivery has been completed. Thank you for choosing us! — Velo`;
    case "cancelled":
      return `${hi}unfortunately this delivery was cancelled. Please reach out if you have any questions. — Velo`;
    default:
      return `${hi}here's an update on your delivery. — Velo`;
  }
}

/**
 * Open WhatsApp with a pre-filled message to the given number.
 * Returns false if the number is unusable. If the number isn't on WhatsApp,
 * WhatsApp itself shows "this number is not on WhatsApp".
 */
export async function openWhatsApp(
  rawNumber: string | null | undefined,
  message: string
): Promise<boolean> {
  const number = toWhatsAppNumber(rawNumber);
  if (!number) return false;
  const url = `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}
