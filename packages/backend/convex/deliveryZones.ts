import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import { Id } from "./_generated/dataModel";
import { assertCanAddZone } from "./subscriptions";

const zoneObject = v.object({
  _id: v.id("deliveryZones"),
  _creationTime: v.number(),
  ownerId: v.id("users"),
  name: v.string(),
  fee: v.number(),
  isActive: v.boolean(),
});

async function requireOwner(ctx: any): Promise<Id<"users">> {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new Error("Not authenticated");
  const profile = await ctx.db
    .query("userProfiles")
    .withIndex("by_userId", (q: any) => q.eq("userId", userId))
    .first();
  if (!profile || profile.role !== "owner") {
    throw new Error("Only business owners can manage delivery zones");
  }
  return userId;
}

export const listMine = query({
  args: {},
  returns: v.array(zoneObject),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    return await ctx.db
      .query("deliveryZones")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", userId))
      .order("desc")
      .collect();
  },
});

/** Seed the two default zones the first time an owner has none. */
export const ensureDefaults = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const ownerId = await requireOwner(ctx);
    const existing = await ctx.db
      .query("deliveryZones")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", ownerId))
      .first();
    if (existing) return null; // already has zones — don't re-seed

    await ctx.db.insert("deliveryZones", {
      ownerId, name: "Lagos Island", fee: 4000, isActive: true,
    });
    await ctx.db.insert("deliveryZones", {
      ownerId, name: "Mainland", fee: 6000, isActive: true,
    });
    return null;
  },
});

export const create = mutation({
  args: { name: v.string(), fee: v.number() },
  returns: v.id("deliveryZones"),
  handler: async (ctx, args) => {
    const ownerId = await requireOwner(ctx);
    if (!args.name.trim()) throw new Error("Zone name is required");
    if (args.fee < 0 || isNaN(args.fee)) throw new Error("Enter a valid fee");
    await assertCanAddZone(ctx, ownerId);
    return await ctx.db.insert("deliveryZones", {
      ownerId,
      name: args.name.trim(),
      fee: Math.round(args.fee),
      isActive: true,
    });
  },
});

export const update = mutation({
  args: {
    zoneId: v.id("deliveryZones"),
    name: v.optional(v.string()),
    fee: v.optional(v.number()),
    isActive: v.optional(v.boolean()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const ownerId = await requireOwner(ctx);
    const zone = await ctx.db.get(args.zoneId);
    if (!zone) throw new Error("Zone not found");
    if (zone.ownerId !== ownerId) throw new Error("Not your zone");
    await ctx.db.patch(args.zoneId, {
      ...(args.name !== undefined && { name: args.name.trim() }),
      ...(args.fee !== undefined && { fee: Math.round(args.fee) }),
      ...(args.isActive !== undefined && { isActive: args.isActive }),
    });
    return null;
  },
});

export const remove = mutation({
  args: { zoneId: v.id("deliveryZones") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const ownerId = await requireOwner(ctx);
    const zone = await ctx.db.get(args.zoneId);
    if (!zone) throw new Error("Zone not found");
    if (zone.ownerId !== ownerId) throw new Error("Not your zone");
    await ctx.db.delete(args.zoneId);
    return null;
  },
});
