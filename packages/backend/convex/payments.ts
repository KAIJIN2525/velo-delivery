import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";

const paymentWithRider = v.object({
  _id: v.id("payments"),
  _creationTime: v.number(),
  ownerId: v.id("users"),
  riderId: v.id("riders"),
  amount: v.number(),
  currency: v.string(),
  note: v.optional(v.string()),
  status: v.union(v.literal("pending"), v.literal("paid")),
  paidAt: v.optional(v.number()),
  tripId: v.optional(v.id("trips")),
  riderName: v.string(),
  riderPhone: v.string(),
  riderVehicle: v.string(),
});

export const create = mutation({
  args: {
    riderId: v.id("riders"),
    amount: v.number(),
    currency: v.string(),
    note: v.optional(v.string()),
    tripId: v.optional(v.id("trips")),
  },
  returns: v.id("payments"),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const rider = await ctx.db.get(args.riderId);
    if (!rider) throw new Error("Rider not found");
    if (rider.ownerId !== userId) throw new Error("Rider does not belong to your fleet");
    const paymentId = await ctx.db.insert("payments", {
      ownerId: userId,
      riderId: args.riderId,
      amount: args.amount,
      currency: args.currency,
      note: args.note,
      status: "paid",
      paidAt: Date.now(),
      tripId: args.tripId,
    });
    return paymentId;
  },
});

export const markPaid = mutation({
  args: { paymentId: v.id("payments") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const payment = await ctx.db.get(args.paymentId);
    if (!payment) throw new Error("Payment not found");
    if (payment.ownerId !== userId) throw new Error("Not authorized");
    await ctx.db.patch(args.paymentId, { status: "paid", paidAt: Date.now() });
    return null;
  },
});

export const listByOwner = query({
  args: {},
  returns: v.array(paymentWithRider),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    const payments = await ctx.db
      .query("payments")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", userId))
      .order("desc")
      .collect();
    const results = [];
    for (const p of payments) {
      const rider = await ctx.db.get(p.riderId);
      if (!rider) continue;
      const profile = await ctx.db
        .query("userProfiles")
        .withIndex("by_userId", (q) => q.eq("userId", rider.userId))
        .first();
      if (!profile) continue;
      results.push({
        ...p,
        riderName: profile.name,
        riderPhone: profile.phone,
        riderVehicle: rider.vehicleType,
      });
    }
    return results;
  },
});

export const listByRider = query({
  args: {},
  returns: v.array(v.any()),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    const rider = await ctx.db
      .query("riders")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .first();
    if (!rider) return [];
    const payments = await ctx.db
      .query("payments")
      .withIndex("by_riderId", (q) => q.eq("riderId", rider._id))
      .order("desc")
      .collect();
    return payments;
  },
});

export const getSummaryByOwner = query({
  args: {},
  returns: v.object({
    totalPaid: v.number(),
    totalPending: v.number(),
    paidCount: v.number(),
    pendingCount: v.number(),
    thisMonthTotal: v.number(),
  }),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return { totalPaid: 0, totalPending: 0, paidCount: 0, pendingCount: 0, thisMonthTotal: 0 };
    const payments = await ctx.db
      .query("payments")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", userId))
      .collect();
    const now = Date.now();
    const monthStart = new Date(now);
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    let totalPaid = 0, totalPending = 0, paidCount = 0, pendingCount = 0, thisMonthTotal = 0;
    for (const p of payments) {
      if (p.status === "paid") {
        totalPaid += p.amount;
        paidCount++;
        if (p._creationTime >= monthStart.getTime()) thisMonthTotal += p.amount;
      } else {
        totalPending += p.amount;
        pendingCount++;
      }
    }
    return { totalPaid, totalPending, paidCount, pendingCount, thisMonthTotal };
  },
});

export const getEarningsByRider = query({
  args: {},
  returns: v.object({
    totalEarned: v.number(),
    currency: v.string(),
    paymentCount: v.number(),
    thisMonthEarned: v.number(),
  }),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return { totalEarned: 0, currency: "USD", paymentCount: 0, thisMonthEarned: 0 };
    const rider = await ctx.db
      .query("riders")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .first();
    if (!rider) return { totalEarned: 0, currency: "USD", paymentCount: 0, thisMonthEarned: 0 };
    const payments = await ctx.db
      .query("payments")
      .withIndex("by_riderId", (q) => q.eq("riderId", rider._id))
      .filter((q) => q.eq(q.field("status"), "paid"))
      .collect();
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    let totalEarned = 0, thisMonthEarned = 0;
    let currency = "USD";
    for (const p of payments) {
      totalEarned += p.amount;
      currency = p.currency;
      if (p._creationTime >= monthStart.getTime()) thisMonthEarned += p.amount;
    }
    return { totalEarned, currency, paymentCount: payments.length, thisMonthEarned };
  },
});
