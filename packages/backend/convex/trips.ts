import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import { internal } from "./_generated/api";
import { sendPush } from "./push";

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
    const trips = await ctx.db.query("trips").order("desc").collect();
    return await enrichTrips(ctx, trips);
  },
});

export const listActive = query({
  args: {},
  returns: v.array(v.any()),
  handler: async (ctx) => {
    const statuses = ["pending", "assigned", "picked_up", "in_transit"] as const;
    const all = [];
    for (const status of statuses) {
      const trips = await ctx.db
        .query("trips")
        .withIndex("by_status", (q) => q.eq("status", status))
        .collect();
      all.push(...trips);
    }
    return await enrichTrips(ctx, all);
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
    const tripId = await ctx.db.insert("trips", {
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
    const msgMap: Record<string, string> = {
      assigned: "A rider accepted your delivery! Open Track to see their live location and ETA.",
      picked_up: "Your package has been picked up and is on its way!",
      in_transit: "Your rider is en route — track their live location on the map.",
      delivered: "Your package has been delivered. Thank you!",
      cancelled: "Your trip was cancelled.",
    };
    if (customer && customer.userId && msgMap[args.status]) {
      await ctx.db.insert("notifications", {
        userId: customer.userId,
        tripId: args.tripId,
        type: "status_update",
        message: msgMap[args.status],
        isRead: false,
      });
      await sendPush(ctx, customer.userId, "Delivery Update 📦", msgMap[args.status]);
    }

    // Notify the business owner when their rider acts on a trip
    if (trip.assignedRiderId) {
      const rider = await ctx.db.get(trip.assignedRiderId);
      if (rider && rider.ownerId) {
        const riderProfile = await ctx.db
          .query("userProfiles")
          .withIndex("by_userId", (q) => q.eq("userId", rider.userId))
          .first();
        const riderName = riderProfile?.name ?? "Your rider";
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

async function enrichTrips(ctx: any, trips: any[]) {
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
      // customerPhone intentionally omitted — riders must not see customer phone numbers
      riderName: riderProfile?.name ?? null,
      riderCurrentLat: rider?.currentLatitude ?? null,
      riderCurrentLng: rider?.currentLongitude ?? null,
      riderVehicle: rider?.vehicleType ?? null,
      riderRating: rider?.rating ?? null,
    });
  }
  return results;
}
