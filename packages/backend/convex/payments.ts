import { v } from "convex/values";
import { mutation, query, internalQuery, internalMutation } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import { sendPush } from "./push";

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

// ─── Settlements (pay riders for delivered, unpaid trips using agreed zone fees) ──

export const getPendingSettlements = query({
  args: {},
  returns: v.array(
    v.object({
      riderId: v.id("riders"),
      riderName: v.string(),
      vehicleType: v.string(),
      deliveryCount: v.number(),
      totalFee: v.number(),
      tripIds: v.array(v.id("trips")),
    })
  ),
  handler: async (ctx) => {
    const ownerId = await getAuthUserId(ctx);
    if (!ownerId) return [];
    const riders = await ctx.db
      .query("riders")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", ownerId))
      .collect();

    const results = [];
    for (const rider of riders) {
      const trips = await ctx.db
        .query("trips")
        .withIndex("by_assignedRiderId", (q) => q.eq("assignedRiderId", rider._id))
        .collect();
      const unpaid = trips.filter(
        (t) => t.status === "delivered" && (t.riderFee ?? 0) > 0 && !t.riderPaidAt
      );
      if (unpaid.length === 0) continue;
      const profile = await ctx.db
        .query("userProfiles")
        .withIndex("by_userId", (q) => q.eq("userId", rider.userId))
        .first();
      results.push({
        riderId: rider._id,
        riderName: profile?.name ?? "Rider",
        vehicleType: rider.vehicleType,
        deliveryCount: unpaid.length,
        totalFee: unpaid.reduce((s, t) => s + (t.riderFee ?? 0), 0),
        tripIds: unpaid.map((t) => t._id),
      });
    }
    return results;
  },
});

// ─── Paystack transfer payout (used by paystack.payRiderTransfer action) ──────

export const preparePayout = internalQuery({
  args: {
    ownerId: v.id("users"),
    riderId: v.id("riders"),
    tripIds: v.array(v.id("trips")),
  },
  returns: v.object({
    total: v.number(),
    recipientCode: v.union(v.string(), v.null()),
    riderName: v.string(),
    balance: v.number(),
  }),
  handler: async (ctx, { ownerId, riderId, tripIds }) => {
    const rider = await ctx.db.get(riderId);
    if (!rider || rider.ownerId !== ownerId) throw new Error("Rider is not in your fleet");
    let total = 0;
    for (const id of tripIds) {
      const trip = await ctx.db.get(id);
      if (trip && trip.assignedRiderId === riderId && !trip.riderPaidAt) {
        total += trip.riderFee ?? 0;
      }
    }
    const profile = await ctx.db
      .query("userProfiles")
      .withIndex("by_userId", (q) => q.eq("userId", rider.userId))
      .first();
    const w = await ctx.db
      .query("wallets")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", ownerId))
      .first();
    return {
      total,
      recipientCode: rider.recipientCode ?? null,
      riderName: profile?.name ?? "Rider",
      balance: w?.balance ?? 0,
    };
  },
});

export const finalizePayout = internalMutation({
  args: {
    ownerId: v.id("users"),
    riderId: v.id("riders"),
    tripIds: v.array(v.id("trips")),
    amount: v.number(),
    transferRef: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const now = Date.now();
    for (const id of args.tripIds) {
      const trip = await ctx.db.get(id);
      if (trip && trip.assignedRiderId === args.riderId && !trip.riderPaidAt) {
        await ctx.db.patch(id, { riderPaidAt: now });
      }
    }
    const w = await ctx.db
      .query("wallets")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", args.ownerId))
      .first();
    if (w) await ctx.db.patch(w._id, { balance: Math.max(0, w.balance - args.amount) });

    await ctx.db.insert("payments", {
      ownerId: args.ownerId,
      riderId: args.riderId,
      amount: args.amount,
      currency: "NGN",
      note: args.transferRef ? `Paystack ${args.transferRef}` : undefined,
      status: "paid",
      paidAt: now,
    });

    const rider = await ctx.db.get(args.riderId);
    if (rider) {
      const m = `Paid to your bank account.`;
      await ctx.db.insert("notifications", {
        userId: rider.userId,
        type: "status_update",
        message: m,
        isRead: false,
      });
      await sendPush(ctx, rider.userId, "Payment Received", m);
    }
    return null;
  },
});

/**
 * Settle a rider's delivered trips: mark them paid, record a payment.
 * Pass the specific tripIds to settle (one for per-ride, many for a daily run).
 * In Part 3 a Paystack transfer wraps this.
 */
export const payRider = mutation({
  args: {
    riderId: v.id("riders"),
    tripIds: v.array(v.id("trips")),
    note: v.optional(v.string()),
  },
  returns: v.id("payments"),
  handler: async (ctx, args) => {
    const ownerId = await getAuthUserId(ctx);
    if (!ownerId) throw new Error("Not authenticated");
    const rider = await ctx.db.get(args.riderId);
    if (!rider || rider.ownerId !== ownerId) throw new Error("Rider is not in your fleet");

    const now = Date.now();
    let total = 0;
    for (const tripId of args.tripIds) {
      const trip = await ctx.db.get(tripId);
      if (!trip || trip.assignedRiderId !== args.riderId) continue;
      if (trip.riderPaidAt) continue; // already settled
      total += trip.riderFee ?? 0;
      await ctx.db.patch(tripId, { riderPaidAt: now });
    }
    if (total <= 0) throw new Error("Nothing to settle for this rider");

    const paymentId = await ctx.db.insert("payments", {
      ownerId,
      riderId: args.riderId,
      amount: total,
      currency: "NGN",
      note: args.note,
      status: "paid",
      paidAt: now,
    });

    // Notify the rider
    const msg = `You've been paid ₦${total.toLocaleString("en")} for ${args.tripIds.length} delivery${args.tripIds.length > 1 ? "s" : ""}.`;
    await ctx.db.insert("notifications", {
      userId: rider.userId,
      type: "status_update",
      message: msg,
      isRead: false,
    });
    await sendPush(ctx, rider.userId, "Payment Received 💰", msg);

    return paymentId;
  },
});
