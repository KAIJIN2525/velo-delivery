import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import { Id } from "./_generated/dataModel";

export const getMyProfile = query({
  args: {},
  returns: v.union(
    v.object({
      _id: v.id("userProfiles"),
      _creationTime: v.number(),
      userId: v.id("users"),
      role: v.union(v.literal("owner"), v.literal("rider"), v.literal("customer")),
      name: v.string(),
      phone: v.string(),
      profileImageId: v.optional(v.id("_storage")),
      isActive: v.boolean(),
    }),
    v.null()
  ),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    return await ctx.db
      .query("userProfiles")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .first();
  },
});

export const createProfile = mutation({
  args: {
    role: v.union(v.literal("owner"), v.literal("rider"), v.literal("customer")),
    name: v.string(),
    phone: v.string(),
    vehicleType: v.optional(
      v.union(v.literal("bike"), v.literal("scooter"), v.literal("car"), v.literal("van"))
    ),
    licensePlate: v.optional(v.string()),
    inviteCode: v.optional(v.string()),
  },
  returns: v.id("userProfiles"),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const existing = await ctx.db
      .query("userProfiles")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .first();
    if (existing) return existing._id;

    // Riders must join a fleet via an invite code from a business owner.
    let ownerId: Id<"users"> | undefined = undefined;
    let acceptedInviteId: Id<"fleetInvites"> | undefined = undefined;
    if (args.role === "rider") {
      const code = args.inviteCode?.trim().toUpperCase();
      if (!code) {
        throw new Error("An invite code from a business owner is required to join as a rider");
      }
      const invite = await ctx.db
        .query("fleetInvites")
        .withIndex("by_code", (q) => q.eq("code", code))
        .first();
      if (!invite) {
        throw new Error("Invite code not found. Check the code and try again.");
      }
      if (invite.status === "accepted") {
        throw new Error("This invite code has already been used.");
      }
      if (invite.status === "revoked" || invite.status === "expired") {
        throw new Error("This invite code has been revoked. Ask your fleet owner for a new one.");
      }
      if (invite.expiresAt && Date.now() > invite.expiresAt) {
        await ctx.db.patch(invite._id, { status: "expired" });
        throw new Error("This invite code has expired (valid for 4 hours). Ask your fleet owner to generate a new one.");
      }
      if (invite.status !== "pending") {
        throw new Error("Invalid invite code.");
      }
      ownerId = invite.ownerId;
      acceptedInviteId = invite._id;
    }

    const profileId = await ctx.db.insert("userProfiles", {
      userId,
      role: args.role,
      name: args.name,
      phone: args.phone,
      isActive: true,
    });

    if (args.role === "rider") {
      if (!args.vehicleType || !args.licensePlate) {
        throw new Error("Vehicle type and license plate required for riders");
      }
      await ctx.db.insert("riders", {
        userId,
        ownerId,
        vehicleType: args.vehicleType,
        licensePlate: args.licensePlate,
        status: "offline",
        rating: 5.0,
        totalDeliveries: 0,
        isActive: true,
      });
      if (acceptedInviteId) {
        await ctx.db.patch(acceptedInviteId, {
          status: "accepted",
          acceptedByUserId: userId,
        });
      }
    } else if (args.role === "customer") {
      await ctx.db.insert("customers", {
        userId,
        savedAddresses: [],
      });
    }

    return profileId;
  },
});

export const updateProfile = mutation({
  args: {
    name: v.optional(v.string()),
    phone: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const profile = await ctx.db
      .query("userProfiles")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .first();
    if (!profile) throw new Error("Profile not found");
    await ctx.db.patch(profile._id, {
      ...(args.name !== undefined && { name: args.name }),
      ...(args.phone !== undefined && { phone: args.phone }),
    });
    return null;
  },
});

export const generateUploadUrl = mutation({
  args: {},
  returns: v.string(),
  handler: async (ctx) => {
    return await ctx.storage.generateUploadUrl();
  },
});
