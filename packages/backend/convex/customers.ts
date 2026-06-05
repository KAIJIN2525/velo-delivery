import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";

const customerWithProfile = v.object({
  _id: v.id("customers"),
  _creationTime: v.number(),
  userId: v.optional(v.id("users")),
  ownerId: v.optional(v.id("users")),
  defaultAddress: v.optional(v.string()),
  defaultLatitude: v.optional(v.number()),
  defaultLongitude: v.optional(v.number()),
  savedAddresses: v.array(v.string()),
  name: v.string(),
  phone: v.string(),
  totalTrips: v.number(),
});

/**
 * Resolve a customer's display name + phone.
 * App users → from their userProfile. Owner-created contacts → stored fields.
 */
async function resolveNamePhone(
  ctx: any,
  customer: any
): Promise<{ name: string; phone: string } | null> {
  if (customer.userId) {
    const profile = await ctx.db
      .query("userProfiles")
      .withIndex("by_userId", (q: any) => q.eq("userId", customer.userId))
      .first();
    if (profile) return { name: profile.name, phone: profile.phone };
  }
  if (customer.name) {
    return { name: customer.name, phone: customer.phone ?? "" };
  }
  return null;
}

export const listAll = query({
  args: {},
  returns: v.array(customerWithProfile),
  handler: async (ctx) => {
    const ownerId = await getAuthUserId(ctx);
    if (!ownerId) return [];

    // Contacts this owner created
    const owned = await ctx.db
      .query("customers")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", ownerId))
      .collect();

    const results = [];
    for (const customer of owned) {
      const np = await resolveNamePhone(ctx, customer);
      if (!np) continue;
      const trips = await ctx.db
        .query("trips")
        .withIndex("by_customerId", (q) => q.eq("customerId", customer._id))
        .collect();
      results.push({ ...customer, name: np.name, phone: np.phone, totalTrips: trips.length });
    }
    return results;
  },
});

export const createCustomer = mutation({
  args: {
    name: v.string(),
    phone: v.optional(v.string()),
    defaultAddress: v.optional(v.string()),
    defaultLatitude: v.optional(v.number()),
    defaultLongitude: v.optional(v.number()),
  },
  returns: v.id("customers"),
  handler: async (ctx, args) => {
    const ownerId = await getAuthUserId(ctx);
    if (!ownerId) throw new Error("Not authenticated");
    if (!args.name.trim()) throw new Error("Customer name is required");

    const profile = await ctx.db
      .query("userProfiles")
      .withIndex("by_userId", (q) => q.eq("userId", ownerId))
      .first();
    if (!profile || profile.role !== "owner") {
      throw new Error("Only business owners can add customers");
    }

    return await ctx.db.insert("customers", {
      ownerId,
      name: args.name.trim(),
      phone: args.phone?.trim() || undefined,
      defaultAddress: args.defaultAddress?.trim() || undefined,
      defaultLatitude: args.defaultLatitude,
      defaultLongitude: args.defaultLongitude,
      savedAddresses: args.defaultAddress?.trim() ? [args.defaultAddress.trim()] : [],
    });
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
