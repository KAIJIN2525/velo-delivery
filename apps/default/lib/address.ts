/**
 * Friendly short form of a stored address for list rows (Uber-style):
 * "Thomas Estate, Ajah 106104, Lekki, Lagos, Nigeria" → "Thomas Estate, Ajah 106104".
 * Full addresses still show on detail screens.
 */
export function shortAddress(addr?: string | null): string {
  if (!addr) return "";
  const parts = addr.split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length <= 1) return addr.trim();
  const two = `${parts[0]}, ${parts[1]}`;
  return two.length <= 40 ? two : parts[0];
}
