import { v } from "convex/values";
import { mutation, query, internalMutation } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";

const riderWithProfile = v.object({
  _id: v.id("riders"),
  _creationTime: v.number(),
  userId: v.id("users"),
  ownerId: v.optional(v.id("users")),
  vehicleType: v.union(v.literal("bike"), v.literal("scooter"), v.literal("car"), v.literal("van")),
  licensePlate: v.string(),
  currentLatitude: v.optional(v.number()),
  currentLongitude: v.optional(v.number()),
  status: v.union(v.literal("available"), v.literal("busy"), v.literal("offline")),
  rating: v.number(),
  totalDeliveries: v.number(),
  isActive: v.boolean(),
  bankName: v.optional(v.string()),
  bankCode: v.optional(v.string()),
  accountNumber: v.optional(v.string()),
  accountName: v.optional(v.string()),
  recipientCode: v.optional(v.string()),
  name: v.string(),
  phone: v.string(),
  profileImageId: v.optional(v.id("_storage")),
});

export const listAll = query({
  args: {},
  returns: v.array(riderWithProfile),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    const riders = await ctx.db
      .query("riders")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", userId))
      .collect();
    const results = [];
    for (const rider of riders) {
      const profile = await ctx.db
        .query("userProfiles")
        .withIndex("by_userId", (q) => q.eq("userId", rider.userId))
        .first();
      if (!profile) continue;
      results.push({
        ...rider,
        name: profile.name,
        phone: profile.phone,
        profileImageId: profile.profileImageId,
      });
    }
    return results;
  },
});

export const listAvailable = query({
  args: {},
  returns: v.array(riderWithProfile),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    const riders = await ctx.db
      .query("riders")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", userId))
      .collect();
    const results = [];
    for (const rider of riders) {
      if (rider.status !== "available") continue;
      const profile = await ctx.db
        .query("userProfiles")
        .withIndex("by_userId", (q) => q.eq("userId", rider.userId))
        .first();
      if (!profile) continue;
      results.push({
        ...rider,
        name: profile.name,
        phone: profile.phone,
        profileImageId: profile.profileImageId,
      });
    }
    return results;
  },
});

export const getMyRider = query({
  args: {},
  returns: v.union(riderWithProfile, v.null()),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const rider = await ctx.db
      .query("riders")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .first();
    if (!rider) return null;
    const profile = await ctx.db
      .query("userProfiles")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .first();
    if (!profile) return null;
    return { ...rider, name: profile.name, phone: profile.phone, profileImageId: profile.profileImageId };
  },
});

export const updateStatus = mutation({
  args: { status: v.union(v.literal("available"), v.literal("busy"), v.literal("offline")) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const rider = await ctx.db
      .query("riders")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .first();
    if (!rider) throw new Error("Rider not found");
    await ctx.db.patch(rider._id, { status: args.status });
    return null;
  },
});

export const updateLocation = mutation({
  args: { latitude: v.number(), longitude: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const rider = await ctx.db
      .query("riders")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .first();
    if (!rider) throw new Error("Rider not found");
    await ctx.db.patch(rider._id, {
      currentLatitude: args.latitude,
      currentLongitude: args.longitude,
    });
    return null;
  },
});

export const toggleActive = mutation({
  args: { riderId: v.id("riders"), isActive: v.boolean() },
  returns: v.null(),
  handler: async (ctx, args) => {
    await ctx.db.patch(args.riderId, { isActive: args.isActive });
    if (!args.isActive) {
      await ctx.db.patch(args.riderId, { status: "offline" });
    }
    return null;
  },
});

export const deleteRider = mutation({
  args: { riderId: v.id("riders") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const rider = await ctx.db.get(args.riderId);
    if (!rider) throw new Error("Rider not found");
    const profile = await ctx.db
      .query("userProfiles")
      .withIndex("by_userId", (q) => q.eq("userId", rider.userId))
      .first();
    if (profile) await ctx.db.patch(profile._id, { isActive: false });
    await ctx.db.patch(args.riderId, { isActive: false, status: "offline" });
    return null;
  },
});

/** Save payout/bank details for a rider (called from the Paystack setup action). */
export const setBankDetails = internalMutation({
  args: {
    userId: v.id("users"),
    bankName: v.string(),
    bankCode: v.string(),
    accountNumber: v.string(),
    accountName: v.string(),
    recipientCode: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const rider = await ctx.db
      .query("riders")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .first();
    if (!rider) throw new Error("Rider not found");
    await ctx.db.patch(rider._id, {
      bankName: args.bankName,
      bankCode: args.bankCode,
      accountNumber: args.accountNumber,
      accountName: args.accountName,
      recipientCode: args.recipientCode,
    });
    return null;
  },
});
