import { v } from "convex/values";
import { mutation, query, internalMutation } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import { internal } from "./_generated/api";
import { sendPush } from "./push";
import { scheduleSms } from "./sms";
import { assertCanDispatch, isBusiness } from "./subscriptions";

/** Resolve a customer's phone — owner-typed `phone`, else the app user's profile phone. */
async function resolveCustomerPhone(ctx: any, customer: any): Promise<string | null> {
  if (!customer) return null;
  if (customer.phone) return customer.phone as string;
  if (customer.userId) {
    const p = await ctx.db
      .query("userProfiles")
      .withIndex("by_userId", (q: any) => q.eq("userId", customer.userId))
      .first();
    return p?.phone ?? null;
  }
  return null;
}

const tripStatus = v.union(
  v.literal("pending"),
  v.literal("assigned"),
  v.literal("picked_up"),
  v.literal("in_transit"),
  v.literal("delivered"),
  v.literal("cancelled")
);

export const listAll = query({
  args: {},
  returns: v.array(v.any()),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    // Scoped to the signed-in owner — never expose other businesses' trips.
    const trips = await ctx.db
      .query("trips")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", userId))
      .order("desc")
      .collect();
    return await enrichTrips(ctx, trips, { includeCustomerPhone: true });
  },
});

export const listActive = query({
  args: {},
  returns: v.array(v.any()),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    const owned = await ctx.db
      .query("trips")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", userId))
      .collect();
    const active = owned.filter((t) =>
      ["pending", "assigned", "picked_up", "in_transit"].includes(t.status)
    );
    return await enrichTrips(ctx, active, { includeCustomerPhone: true });
  },
});

/**
 * One-time migration: set `ownerId` on legacy trips created before owner-scoping.
 * Derives the owner from the trip's customer, falling back to the assigned rider.
 * Idempotent — only fills trips that are missing an owner. Run via:
 *   npx convex run trips:backfillTripOwners
 */
export const backfillTripOwners = internalMutation({
  args: {},
  returns: v.object({ updated: v.number(), skipped: v.number() }),
  handler: async (ctx) => {
    const trips = await ctx.db.query("trips").collect();
    let updated = 0;
    let skipped = 0;
    for (const trip of trips) {
      if (trip.ownerId) continue;
      let ownerId: typeof trip.ownerId = undefined;
      const customer = await ctx.db.get(trip.customerId);
      if (customer?.ownerId) ownerId = customer.ownerId;
      if (!ownerId && trip.assignedRiderId) {
        const rider = await ctx.db.get(trip.assignedRiderId);
        if (rider?.ownerId) ownerId = rider.ownerId;
      }
      if (ownerId) {
        await ctx.db.patch(trip._id, { ownerId });
        updated++;
      } else {
        skipped++;
      }
    }
    return { updated, skipped };
  },
});

export const listMyRiderTrips = query({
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
    const trips = await ctx.db
      .query("trips")
      .withIndex("by_assignedRiderId", (q) => q.eq("assignedRiderId", rider._id))
      .order("desc")
      .collect();
    return await enrichTrips(ctx, trips);
  },
});

export const getMyActiveRiderTrip = query({
  args: {},
  returns: v.union(v.any(), v.null()),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const rider = await ctx.db
      .query("riders")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .first();
    if (!rider) return null;
    const trips = await ctx.db
      .query("trips")
      .withIndex("by_assignedRiderId", (q) => q.eq("assignedRiderId", rider._id))
      .collect();
    // Include "pending" so rider sees newly dispatched trips awaiting acceptance
    const active = trips.find((t) =>
      ["pending", "assigned", "picked_up", "in_transit"].includes(t.status)
    );
    if (!active) return null;
    const enriched = await enrichTrips(ctx, [active]);
    return enriched[0] ?? null;
  },
});

export const listMyCustomerTrips = query({
  args: {},
  returns: v.array(v.any()),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    const customer = await ctx.db
      .query("customers")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .first();
    if (!customer) return [];
    const trips = await ctx.db
      .query("trips")
      .withIndex("by_customerId", (q) => q.eq("customerId", customer._id))
      .order("desc")
      .collect();
    return await enrichTrips(ctx, trips);
  },
});

export const getMyActiveCustomerTrip = query({
  args: {},
  returns: v.union(v.any(), v.null()),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const customer = await ctx.db
      .query("customers")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .first();
    if (!customer) return null;
    const trips = await ctx.db
      .query("trips")
      .withIndex("by_customerId", (q) => q.eq("customerId", customer._id))
      .collect();
    const active = trips.find((t) =>
      ["pending", "assigned", "picked_up", "in_transit"].includes(t.status)
    );
    if (!active) return null;
    const enriched = await enrichTrips(ctx, [active]);
    return enriched[0] ?? null;
  },
});

export const createTrip = mutation({
  args: {
    customerId: v.id("customers"),
    pickupAddress: v.string(),
    pickupLat: v.number(),
    pickupLng: v.number(),
    dropoffAddress: v.string(),
    dropoffLat: v.number(),
    dropoffLng: v.number(),
    assignedRiderId: v.optional(v.id("riders")),
    notesToRider: v.optional(v.string()),
    distanceKm: v.optional(v.number()),
    estimatedDurationMinutes: v.optional(v.number()),
    deliveryZoneId: v.optional(v.id("deliveryZones")),
    riderFee: v.optional(v.number()),
  },
  returns: v.id("trips"),
  handler: async (ctx, args) => {
    const ownerId = await getAuthUserId(ctx);
    if (!ownerId) throw new Error("Not authenticated");
    await assertCanDispatch(ctx, ownerId);

    const tripId = await ctx.db.insert("trips", {
      ownerId,
      customerId: args.customerId,
      pickupAddress: args.pickupAddress,
      pickupLat: args.pickupLat,
      pickupLng: args.pickupLng,
      dropoffAddress: args.dropoffAddress,
      dropoffLat: args.dropoffLat,
      dropoffLng: args.dropoffLng,
      assignedRiderId: args.assignedRiderId,
      // Always start as "pending" — rider must accept to move to "assigned"
      status: "pending",
      notesToRider: args.notesToRider,
      distanceKm: args.distanceKm,
      estimatedDurationMinutes: args.estimatedDurationMinutes,
      deliveryZoneId: args.deliveryZoneId,
      riderFee: args.riderFee,
    });

    if (args.assignedRiderId) {
      const rider = await ctx.db.get(args.assignedRiderId);
      if (rider) {
        // Don't mark rider as busy until they accept the trip
        const msg = `New trip dispatched to you — pick up at ${args.pickupAddress}. Accept to confirm.`;
        await ctx.db.insert("notifications", {
          userId: rider.userId,
          tripId,
          type: "dispatch",
          message: msg,
          isRead: false,
        });
        await sendPush(ctx, rider.userId, "New Dispatch 🛵", msg);
      }
    }

    const customer = await ctx.db.get(args.customerId);
    if (customer && customer.userId) {
      const msg = "Your delivery has been created.";
      await ctx.db.insert("notifications", {
        userId: customer.userId,
        tripId,
        type: "status_update",
        message: msg,
        isRead: false,
      });
      await sendPush(ctx, customer.userId, "Order Created 📦", msg);
    }
    // SMS the customer too (Business feature) — reaches them even without the app.
    if (await isBusiness(ctx, ownerId)) {
      await scheduleSms(
        ctx,
        await resolveCustomerPhone(ctx, customer),
        "Velo: Your delivery has been created. We'll text you updates as your rider progresses."
      );
    }

    return tripId;
  },
});

export const updateStatus = mutation({
  args: { tripId: v.id("trips"), status: tripStatus },
  returns: v.null(),
  handler: async (ctx, args) => {
    const trip = await ctx.db.get(args.tripId);
    if (!trip) throw new Error("Trip not found");

    const updates: Record<string, unknown> = { status: args.status };
    // NOTE: a rider may hold multiple active trips at once (a queue), so we
    // no longer flip rider.status to "busy"/"available" automatically here.
    // Availability is controlled by the rider's manual online/offline toggle,
    // which keeps them eligible for additional dispatches.
    if (args.status === "picked_up") updates.pickedUpAt = Date.now();
    if (args.status === "delivered") {
      updates.deliveredAt = Date.now();
      if (trip.pickedUpAt) {
        updates.actualDurationMinutes = Math.round((Date.now() - trip.pickedUpAt) / 60000);
      }
      if (trip.assignedRiderId) {
        const rider = await ctx.db.get(trip.assignedRiderId);
        if (rider) {
          // Only count the completed delivery — leave availability untouched
          await ctx.db.patch(trip.assignedRiderId, {
            totalDeliveries: rider.totalDeliveries + 1,
          });
        }
      }
    }

    await ctx.db.patch(args.tripId, updates);

    const customer = await ctx.db.get(trip.customerId);

    // Rider details for richer, ride-hailing-style notifications (name · vehicle · plate).
    const rider = trip.assignedRiderId ? await ctx.db.get(trip.assignedRiderId) : null;
    const riderProfile = rider
      ? await ctx.db
          .query("userProfiles")
          .withIndex("by_userId", (q) => q.eq("userId", rider.userId))
          .first()
      : null;
    const riderName = riderProfile?.name ?? "Your rider";
    const vehicle = rider ? rider.vehicleType.charAt(0).toUpperCase() + rider.vehicleType.slice(1) : "";
    const ride = rider ? `${vehicle}${rider.licensePlate ? ` · ${rider.licensePlate}` : ""}` : "";
    const dropoff = trip.dropoffAddress;

    // Customer-facing copy: a title + a body, modeled on ride-hailing updates.
    const custMsg: Record<string, { title: string; body: string }> = {
      assigned: {
        title: "Rider on the way 🛵",
        body: `${riderName} accepted your delivery${ride ? ` — ${ride}` : ""}. Track their live location in the app.`,
      },
      picked_up: {
        title: "Package picked up 📦",
        body: `${riderName} has your package and is heading to ${dropoff}.`,
      },
      in_transit: {
        title: "On the way 🛵",
        body: `${riderName} is en route to ${dropoff}. Follow along live in the app.`,
      },
      delivered: {
        title: "Delivered ✅",
        body: "Your package has arrived. Thanks for choosing Velo!",
      },
      cancelled: {
        title: "Trip cancelled",
        body: "Your delivery was cancelled. Reach out if you have any questions.",
      },
    };

    const cm = custMsg[args.status];
    if (customer && customer.userId && cm) {
      await ctx.db.insert("notifications", {
        userId: customer.userId,
        tripId: args.tripId,
        type: "status_update",
        message: cm.body,
        isRead: false,
      });
      await sendPush(ctx, customer.userId, cm.title, cm.body);
    }
    // SMS the status update to the customer's phone (Business feature; app-less customers included).
    if (cm && trip.ownerId && (await isBusiness(ctx, trip.ownerId))) {
      await scheduleSms(ctx, await resolveCustomerPhone(ctx, customer), `Velo: ${cm.body}`);
    }

    // Notify the business owner when their rider acts on a trip
    if (rider && rider.ownerId) {
      const custName = customer
        ? (customer.userId
            ? (await ctx.db.query("userProfiles").withIndex("by_userId", (q) => q.eq("userId", customer.userId!)).first())?.name ?? "customer"
            : customer.name ?? "customer")
        : "customer";
      const ownerMsgMap: Record<string, string> = {
        assigned: `${riderName} accepted the trip to ${custName}.`,
        picked_up: `${riderName} picked up the package for ${custName}.`,
        in_transit: `${riderName} is on the way to ${custName}.`,
        delivered: `${riderName} delivered the package to ${custName}.`,
        cancelled: `${riderName} declined/cancelled the trip to ${custName}.`,
      };
      if (ownerMsgMap[args.status]) {
        await ctx.db.insert("notifications", {
          userId: rider.ownerId,
          tripId: args.tripId,
          type: "status_update",
          message: ownerMsgMap[args.status],
          isRead: false,
        });
        await sendPush(ctx, rider.ownerId, "Fleet Update 🚚", ownerMsgMap[args.status]);
      }
    }

    return null;
  },
});

export const reassignRider = mutation({
  args: { tripId: v.id("trips"), newRiderId: v.id("riders") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const trip = await ctx.db.get(args.tripId);
    if (!trip) throw new Error("Trip not found");
    if (trip.assignedRiderId) {
      await ctx.db.patch(trip.assignedRiderId, { status: "available" });
    }
    // Set back to "pending" so the new rider must accept
    await ctx.db.patch(args.tripId, { assignedRiderId: args.newRiderId, status: "pending" });
    const newRider = await ctx.db.get(args.newRiderId);
    if (newRider) {
      await ctx.db.insert("notifications", {
        userId: newRider.userId,
        tripId: args.tripId,
        type: "dispatch",
        message: `Trip reassigned to you — pick up at ${trip.pickupAddress}. Accept to confirm.`,
        isRead: false,
      });
    }
    return null;
  },
});

export const cancelTrip = mutation({
  args: { tripId: v.id("trips") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const trip = await ctx.db.get(args.tripId);
    if (!trip) throw new Error("Trip not found");
    if (trip.assignedRiderId) {
      await ctx.db.patch(trip.assignedRiderId, { status: "available" });
    }
    await ctx.db.patch(args.tripId, { status: "cancelled" });
    return null;
  },
});

export const saveDeliveryPhoto = mutation({
  args: { tripId: v.id("trips"), storageId: v.id("_storage") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await ctx.db.patch(args.tripId, { deliveryPhotoId: args.storageId });
    return null;
  },
});

async function enrichTrips(ctx: any, trips: any[], opts?: { includeCustomerPhone?: boolean }) {
  const results = [];
  for (const trip of trips) {
    const customer = await ctx.db.get(trip.customerId);
    const customerProfile = customer
      ? await ctx.db
          .query("userProfiles")
          .withIndex("by_userId", (q: any) => q.eq("userId", customer.userId))
          .first()
      : null;
    const rider = trip.assignedRiderId ? await ctx.db.get(trip.assignedRiderId) : null;
    const riderProfile = rider
      ? await ctx.db
          .query("userProfiles")
          .withIndex("by_userId", (q: any) => q.eq("userId", rider.userId))
          .first()
      : null;
    results.push({
      ...trip,
      customerName: customerProfile?.name ?? "Unknown",
      // customerPhone is exposed ONLY to owner-facing queries — riders must never see it.
      customerPhone: opts?.includeCustomerPhone
        ? (customer?.phone ?? customerProfile?.phone ?? null)
        : undefined,
      riderName: riderProfile?.name ?? null,
      riderCurrentLat: rider?.currentLatitude ?? null,
      riderCurrentLng: rider?.currentLongitude ?? null,
      riderVehicle: rider?.vehicleType ?? null,
      riderRating: rider?.rating ?? null,
    });
  }
  return results;
}
