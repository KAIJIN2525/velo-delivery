import { v } from "convex/values";
import { query, internalMutation, internalQuery } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";

/** Look up a user's email (for Paystack). */
export const getUserEmail = internalQuery({
  args: { userId: v.id("users") },
  returns: v.union(v.string(), v.null()),
  handler: async (ctx, { userId }) => {
    const user = await ctx.db.get(userId);
    return (user as any)?.email ?? null;
  },
});

/** References of an owner's not-yet-credited funding attempts. */
export const listPendingFundings = internalQuery({
  args: { ownerId: v.id("users") },
  returns: v.array(v.string()),
  handler: async (ctx, { ownerId }) => {
    const rows = await ctx.db
      .query("walletFundings")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", ownerId))
      .collect();
    return rows.filter((r) => r.status === "pending").map((r) => r.reference);
  },
});

export const getMyWallet = query({
  args: {},
  returns: v.object({ balance: v.number() }),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return { balance: 0 };
    const w = await ctx.db
      .query("wallets")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", userId))
      .first();
    return { balance: w?.balance ?? 0 };
  },
});

/** Record a funding attempt as pending (called from the initialize action). */
export const recordFundingPending = internalMutation({
  args: { ownerId: v.id("users"), reference: v.string(), amount: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    await ctx.db.insert("walletFundings", {
      ownerId: args.ownerId,
      reference: args.reference,
      amount: args.amount,
      status: "pending",
    });
    return null;
  },
});

/** Credit the wallet for a verified funding. Idempotent per reference. */
export const creditWallet = internalMutation({
  args: { reference: v.string() },
  returns: v.object({ credited: v.boolean(), amount: v.number() }),
  handler: async (ctx, { reference }) => {
    const funding = await ctx.db
      .query("walletFundings")
      .withIndex("by_reference", (q) => q.eq("reference", reference))
      .first();
    if (!funding) return { credited: false, amount: 0 };
    if (funding.status === "success") return { credited: false, amount: funding.amount };

    await ctx.db.patch(funding._id, { status: "success" });
    const w = await ctx.db
      .query("wallets")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", funding.ownerId))
      .first();
    if (w) {
      await ctx.db.patch(w._id, { balance: w.balance + funding.amount });
    } else {
      await ctx.db.insert("wallets", { ownerId: funding.ownerId, balance: funding.amount });
    }
    return { credited: true, amount: funding.amount };
  },
});

/** Deduct from wallet (used by payouts). Returns false if insufficient funds. */
export const debitWallet = internalMutation({
  args: { ownerId: v.id("users"), amount: v.number() },
  returns: v.boolean(),
  handler: async (ctx, { ownerId, amount }) => {
    const w = await ctx.db
      .query("wallets")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", ownerId))
      .first();
    if (!w || w.balance < amount) return false;
    await ctx.db.patch(w._id, { balance: w.balance - amount });
    return true;
  },
});
