import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import { Id } from "./_generated/dataModel";
import { assertCanAddRider } from "./subscriptions";

const INVITE_TTL_MS = 4 * 60 * 60 * 1000; // 4 hours

const inviteObject = v.object({
  _id: v.id("fleetInvites"),
  _creationTime: v.number(),
  ownerId: v.id("users"),
  code: v.string(),
  inviteeName: v.optional(v.string()),
  inviteePhone: v.optional(v.string()),
  status: v.union(
    v.literal("pending"),
    v.literal("accepted"),
    v.literal("revoked"),
    v.literal("expired")
  ),
  acceptedByUserId: v.optional(v.id("users")),
  expiresAt: v.optional(v.number()),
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
    inviteeName: v.string(),
    inviteePhone: v.optional(v.string()),
  },
  returns: v.string(),
  handler: async (ctx, args) => {
    const ownerId = await requireOwner(ctx);

    if (!args.inviteeName.trim()) {
      throw new Error("Rider name is required to create an invite");
    }

    // Free plan caps the fleet size.
    await assertCanAddRider(ctx, ownerId);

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

    const expiresAt = Date.now() + INVITE_TTL_MS;

    await ctx.db.insert("fleetInvites", {
      ownerId,
      code,
      inviteeName: args.inviteeName.trim(),
      inviteePhone: args.inviteePhone?.trim() || undefined,
      status: "pending",
      expiresAt,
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
    const invites = await ctx.db
      .query("fleetInvites")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", userId))
      .order("desc")
      .collect();
    // Return all but annotate expired ones (status mutation happens in markExpired)
    return invites;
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

/**
 * Mark expired invites — call this from the rider's perspective
 * to atomically expire invites past their TTL.
 */
export const markExpiredInvites = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const now = Date.now();
    const pending = await ctx.db
      .query("fleetInvites")
      .filter((q) => q.eq(q.field("status"), "pending"))
      .collect();
    for (const inv of pending) {
      if (inv.expiresAt && now > inv.expiresAt) {
        await ctx.db.patch(inv._id, { status: "expired" });
      }
    }
    return null;
  },
});

/**
 * Look up an invite by code.
 * Returns details the rider sees before accepting.
 */
export const lookupInvite = query({
  args: { code: v.string() },
  returns: v.union(
    v.object({
      valid: v.boolean(),
      expired: v.optional(v.boolean()),
      ownerName: v.optional(v.string()),
      inviteeName: v.optional(v.string()),
      inviteePhone: v.optional(v.string()),
      expiresAt: v.optional(v.number()),
      minutesLeft: v.optional(v.number()),
    }),
    v.null()
  ),
  handler: async (ctx, args) => {
    const code = args.code.trim().toUpperCase();
    if (code.length < 4) return null;

    const invite = await ctx.db
      .query("fleetInvites")
      .withIndex("by_code", (q) => q.eq("code", code))
      .first();

    if (!invite) return { valid: false };

    // Expired
    if (invite.expiresAt && Date.now() > invite.expiresAt) {
      return { valid: false, expired: true };
    }

    if (invite.status === "revoked" || invite.status === "expired") {
      return { valid: false };
    }

    if (invite.status === "accepted") {
      return { valid: false };
    }

    const ownerProfile = await ctx.db
      .query("userProfiles")
      .withIndex("by_userId", (q) => q.eq("userId", invite.ownerId))
      .first();

    const minutesLeft = invite.expiresAt
      ? Math.max(0, Math.round((invite.expiresAt - Date.now()) / 60000))
      : undefined;

    return {
      valid: true,
      ownerName: ownerProfile?.name,
      inviteeName: invite.inviteeName,
      inviteePhone: invite.inviteePhone,
      expiresAt: invite.expiresAt,
      minutesLeft,
    };
  },
});
