import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import { Id } from "./_generated/dataModel";

const inviteObject = v.object({
  _id: v.id("fleetInvites"),
  _creationTime: v.number(),
  ownerId: v.id("users"),
  code: v.string(),
  inviteeName: v.optional(v.string()),
  inviteePhone: v.optional(v.string()),
  status: v.union(v.literal("pending"), v.literal("accepted"), v.literal("revoked")),
  acceptedByUserId: v.optional(v.id("users")),
});

function generateCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
}

async function requireOwner(ctx: any): Promise<Id<"users">> {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new Error("Not authenticated");
  const profile = await ctx.db
    .query("userProfiles")
    .withIndex("by_userId", (q: any) => q.eq("userId", userId))
    .first();
  if (!profile || profile.role !== "owner") {
    throw new Error("Only business owners can manage a fleet");
  }
  return userId;
}

export const createInvite = mutation({
  args: {
    inviteeName: v.optional(v.string()),
    inviteePhone: v.optional(v.string()),
  },
  returns: v.string(),
  handler: async (ctx, args) => {
    const ownerId = await requireOwner(ctx);

    // Generate a unique code
    let code = generateCode();
    let existing = await ctx.db
      .query("fleetInvites")
      .withIndex("by_code", (q) => q.eq("code", code))
      .first();
    while (existing) {
      code = generateCode();
      existing = await ctx.db
        .query("fleetInvites")
        .withIndex("by_code", (q) => q.eq("code", code))
        .first();
    }

    await ctx.db.insert("fleetInvites", {
      ownerId,
      code,
      inviteeName: args.inviteeName?.trim() || undefined,
      inviteePhone: args.inviteePhone?.trim() || undefined,
      status: "pending",
    });
    return code;
  },
});

export const listMyInvites = query({
  args: {},
  returns: v.array(inviteObject),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    return await ctx.db
      .query("fleetInvites")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", userId))
      .order("desc")
      .collect();
  },
});

export const revokeInvite = mutation({
  args: { inviteId: v.id("fleetInvites") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const ownerId = await requireOwner(ctx);
    const invite = await ctx.db.get(args.inviteId);
    if (!invite) throw new Error("Invite not found");
    if (invite.ownerId !== ownerId) throw new Error("Not your invite");
    if (invite.status === "accepted") throw new Error("Cannot revoke an accepted invite");
    await ctx.db.patch(args.inviteId, { status: "revoked" });
    return null;
  },
});

// Look up an invite by code (used during rider onboarding to preview the owner).
export const lookupInvite = query({
  args: { code: v.string() },
  returns: v.union(
    v.object({
      valid: v.boolean(),
      ownerName: v.optional(v.string()),
      inviteeName: v.optional(v.string()),
    }),
    v.null()
  ),
  handler: async (ctx, args) => {
    const code = args.code.trim().toUpperCase();
    if (!code) return null;
    const invite = await ctx.db
      .query("fleetInvites")
      .withIndex("by_code", (q) => q.eq("code", code))
      .first();
    if (!invite || invite.status !== "pending") {
      return { valid: false };
    }
    const ownerProfile = await ctx.db
      .query("userProfiles")
      .withIndex("by_userId", (q) => q.eq("userId", invite.ownerId))
      .first();
    return {
      valid: true,
      ownerName: ownerProfile?.name,
      inviteeName: invite.inviteeName,
    };
  },
});
