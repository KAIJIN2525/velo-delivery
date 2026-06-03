import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";

const customerWithProfile = v.object({
  _id: v.id("customers"),
  _creationTime: v.number(),
  userId: v.id("users"),
  defaultAddress: v.optional(v.string()),
  defaultLatitude: v.optional(v.number()),
  defaultLongitude: v.optional(v.number()),
  savedAddresses: v.array(v.string()),
  name: v.string(),
  phone: v.string(),
  totalTrips: v.number(),
});

export const listAll = query({
  args: {},
  returns: v.array(customerWithProfile),
  handler: async (ctx) => {
    const customers = await ctx.db.query("customers").collect();
    const results = [];
    for (const customer of customers) {
      const profile = await ctx.db
        .query("userProfiles")
        .withIndex("by_userId", (q) => q.eq("userId", customer.userId))
        .first();
      if (!profile) continue;
      const trips = await ctx.db
        .query("trips")
        .withIndex("by_customerId", (q) => q.eq("customerId", customer._id))
        .collect();
      results.push({
        ...customer,
        name: profile.name,
        phone: profile.phone,
        totalTrips: trips.length,
      });
    }
    return results;
  },
});

export const getMyCustomer = query({
  args: {},
  returns: v.union(customerWithProfile, v.null()),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const customer = await ctx.db
      .query("customers")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .first();
    if (!customer) return null;
    const profile = await ctx.db
      .query("userProfiles")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .first();
    if (!profile) return null;
    const trips = await ctx.db
      .query("trips")
      .withIndex("by_customerId", (q) => q.eq("customerId", customer._id))
      .collect();
    return { ...customer, name: profile.name, phone: profile.phone, totalTrips: trips.length };
  },
});

export const updateSavedAddresses = mutation({
  args: { savedAddresses: v.array(v.string()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const customer = await ctx.db
      .query("customers")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .first();
    if (!customer) throw new Error("Customer not found");
    await ctx.db.patch(customer._id, { savedAddresses: args.savedAddresses });
    return null;
  },
});

export const updateDefaultAddress = mutation({
  args: { address: v.string(), latitude: v.number(), longitude: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const customer = await ctx.db
      .query("customers")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .first();
    if (!customer) throw new Error("Customer not found");
    await ctx.db.patch(customer._id, {
      defaultAddress: args.address,
      defaultLatitude: args.latitude,
      defaultLongitude: args.longitude,
    });
    return null;
  },
});
