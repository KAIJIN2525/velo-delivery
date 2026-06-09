import { v } from "convex/values";
import { query } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";

/**
 * Owner-scoped analytics for the Reports screen. Everything here is computed
 * from the signed-in owner's own trips — never the whole database.
 */
export const getAnalytics = query({
  args: { days: v.number() },
  returns: v.object({
    totals: v.object({
      total: v.number(),
      delivered: v.number(),
      cancelled: v.number(),
      completionRate: v.number(), // 0–100
      avgMinutes: v.number(),
      riderCost: v.number(), // ₦ agreed to riders for delivered trips in range
    }),
    daily: v.array(v.object({ label: v.string(), count: v.number() })),
    riders: v.array(
      v.object({
        name: v.string(),
        deliveries: v.number(),
        avgMinutes: v.number(),
        earned: v.number(),
      })
    ),
    zones: v.array(v.object({ name: v.string(), count: v.number() })),
  }),
  handler: async (ctx, { days }) => {
    const empty = {
      totals: { total: 0, delivered: 0, cancelled: 0, completionRate: 0, avgMinutes: 0, riderCost: 0 },
      daily: [],
      riders: [],
      zones: [],
    };
    const userId = await getAuthUserId(ctx);
    if (!userId) return empty;

    // Range = the last `days` calendar days, including today (aligned to local midnight
    // so the daily bars and the summary totals always cover exactly the same trips).
    const startToday = new Date();
    startToday.setHours(0, 0, 0, 0);
    const since = startToday.getTime() - (days - 1) * 86400000;

    const owned = await ctx.db
      .query("trips")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", userId))
      .collect();
    const inRange = owned.filter((t) => t._creationTime >= since);
    const delivered = inRange.filter((t) => t.status === "delivered");
    const cancelled = inRange.filter((t) => t.status === "cancelled");

    // ── Daily buckets (oldest → newest) ──
    const counts = new Map<string, number>();
    const order: string[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(startToday.getTime() - i * 86400000);
      const label = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      counts.set(label, 0);
      order.push(label);
    }
    for (const t of inRange) {
      const label = new Date(t._creationTime).toLocaleDateString("en-US", { month: "short", day: "numeric" });
      if (counts.has(label)) counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    const daily = order.map((label) => ({ label, count: counts.get(label) ?? 0 }));

    // ── Aggregate metrics ──
    const timed = delivered.filter((t) => typeof t.actualDurationMinutes === "number");
    const avgMinutes = timed.length
      ? Math.round(timed.reduce((s, t) => s + (t.actualDurationMinutes as number), 0) / timed.length)
      : 0;
    const riderCost = delivered.reduce((s, t) => s + (t.riderFee ?? 0), 0);
    const completionRate = inRange.length ? Math.round((delivered.length / inRange.length) * 100) : 0;

    // ── Rider performance (this owner's riders only) ──
    const riders = await ctx.db
      .query("riders")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", userId))
      .collect();
    const nameById = new Map<string, string>();
    for (const r of riders) {
      const prof = await ctx.db
        .query("userProfiles")
        .withIndex("by_userId", (q) => q.eq("userId", r.userId))
        .first();
      nameById.set(r._id, prof?.name ?? "Rider");
    }
    const riderAgg = new Map<string, { name: string; deliveries: number; mins: number[]; earned: number }>();
    for (const t of delivered) {
      if (!t.assignedRiderId) continue;
      const id = t.assignedRiderId as string;
      const agg = riderAgg.get(id) ?? { name: nameById.get(id) ?? "Rider", deliveries: 0, mins: [], earned: 0 };
      agg.deliveries++;
      if (typeof t.actualDurationMinutes === "number") agg.mins.push(t.actualDurationMinutes);
      agg.earned += t.riderFee ?? 0;
      riderAgg.set(id, agg);
    }
    const ridersOut = Array.from(riderAgg.values())
      .map((a) => ({
        name: a.name,
        deliveries: a.deliveries,
        avgMinutes: a.mins.length ? Math.round(a.mins.reduce((s, m) => s + m, 0) / a.mins.length) : 0,
        earned: a.earned,
      }))
      .sort((a, b) => b.deliveries - a.deliveries);

    // ── Top delivery zones ──
    const zones = await ctx.db
      .query("deliveryZones")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", userId))
      .collect();
    const zoneName = new Map<string, string>();
    for (const z of zones) zoneName.set(z._id, z.name);
    const zoneCount = new Map<string, number>();
    for (const t of inRange) {
      if (!t.deliveryZoneId) continue;
      const name = zoneName.get(t.deliveryZoneId) ?? "Other";
      zoneCount.set(name, (zoneCount.get(name) ?? 0) + 1);
    }
    const zonesOut = Array.from(zoneCount.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    return {
      totals: {
        total: inRange.length,
        delivered: delivered.length,
        cancelled: cancelled.length,
        completionRate,
        avgMinutes,
        riderCost,
      },
      daily,
      riders: ridersOut,
      zones: zonesOut,
    };
  },
});
