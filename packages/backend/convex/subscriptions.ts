import { v } from "convex/values";
import { query, internalMutation, internalQuery } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import { Id } from "./_generated/dataModel";

// ─── Plan config ──────────────────────────────────────────────────────────────

export const BUSINESS_PRICE = 7500; // Naira / month
export const PERIOD_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export const FREE_LIMITS = {
  riders: 2,
  tripsPerMonth: 30,
  zones: 2,
};

export type Plan = "free" | "business";

// ─── Entitlement helpers (imported by other modules) ──────────────────────────

/** The owner's effective plan right now (Business only while the period is unexpired). */
export async function effectivePlan(ctx: any, ownerId: Id<"users">): Promise<Plan> {
  const sub = await ctx.db
    .query("subscriptions")
    .withIndex("by_ownerId", (q: any) => q.eq("ownerId", ownerId))
    .first();
  if (sub && sub.plan === "business" && (sub.currentPeriodEnd ?? 0) > Date.now()) {
    return "business";
  }
  return "free";
}

export async function isBusiness(ctx: any, ownerId: Id<"users">): Promise<boolean> {
  return (await effectivePlan(ctx, ownerId)) === "business";
}

function startOfMonth(): number {
  const d = new Date();
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

async function riderCount(ctx: any, ownerId: Id<"users">): Promise<number> {
  const riders = await ctx.db
    .query("riders")
    .withIndex("by_ownerId", (q: any) => q.eq("ownerId", ownerId))
    .collect();
  return riders.filter((r: any) => r.isActive).length;
}

async function tripsThisMonth(ctx: any, ownerId: Id<"users">): Promise<number> {
  const since = startOfMonth();
  const trips = await ctx.db
    .query("trips")
    .withIndex("by_ownerId", (q: any) => q.eq("ownerId", ownerId))
    .collect();
  return trips.filter((t: any) => t._creationTime >= since).length;
}

async function zoneCount(ctx: any, ownerId: Id<"users">): Promise<number> {
  const zones = await ctx.db
    .query("deliveryZones")
    .withIndex("by_ownerId", (q: any) => q.eq("ownerId", ownerId))
    .collect();
  return zones.length;
}

/** Thrown messages start with this so the client can intercept and route to upgrade. */
const TAG = "UPGRADE_REQUIRED:";

export async function assertCanAddRider(ctx: any, ownerId: Id<"users">): Promise<void> {
  if (await isBusiness(ctx, ownerId)) return;
  if ((await riderCount(ctx, ownerId)) >= FREE_LIMITS.riders) {
    throw new Error(
      `${TAG} Free plan is limited to ${FREE_LIMITS.riders} riders. Upgrade to Business for unlimited riders.`
    );
  }
}

export async function assertCanDispatch(ctx: any, ownerId: Id<"users">): Promise<void> {
  if (await isBusiness(ctx, ownerId)) return;
  if ((await tripsThisMonth(ctx, ownerId)) >= FREE_LIMITS.tripsPerMonth) {
    throw new Error(
      `${TAG} You've used all ${FREE_LIMITS.tripsPerMonth} free dispatches this month. Upgrade to Business for unlimited dispatches.`
    );
  }
}

export async function assertCanAddZone(ctx: any, ownerId: Id<"users">): Promise<void> {
  if (await isBusiness(ctx, ownerId)) return;
  if ((await zoneCount(ctx, ownerId)) >= FREE_LIMITS.zones) {
    throw new Error(
      `${TAG} Free plan is limited to ${FREE_LIMITS.zones} delivery zones. Upgrade to Business for unlimited zones.`
    );
  }
}

export async function requireBusiness(ctx: any, ownerId: Id<"users">, feature: string): Promise<void> {
  if (await isBusiness(ctx, ownerId)) return;
  throw new Error(`${TAG} ${feature} is a Business feature. Upgrade to unlock it.`);
}

// ─── Client query ─────────────────────────────────────────────────────────────

export const getMyPlan = query({
  args: {},
  returns: v.object({
    plan: v.union(v.literal("free"), v.literal("business")),
    currentPeriodEnd: v.union(v.number(), v.null()),
    price: v.number(),
    limits: v.object({
      riders: v.number(),
      tripsPerMonth: v.number(),
      zones: v.number(),
    }),
    usage: v.object({
      riders: v.number(),
      tripsThisMonth: v.number(),
      zones: v.number(),
    }),
  }),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    const empty = {
      plan: "free" as const,
      currentPeriodEnd: null,
      price: BUSINESS_PRICE,
      limits: FREE_LIMITS,
      usage: { riders: 0, tripsThisMonth: 0, zones: 0 },
    };
    if (!userId) return empty;

    const plan = await effectivePlan(ctx, userId);
    const sub = await ctx.db
      .query("subscriptions")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", userId))
      .first();

    return {
      plan,
      currentPeriodEnd: plan === "business" ? (sub?.currentPeriodEnd ?? null) : null,
      price: BUSINESS_PRICE,
      limits: FREE_LIMITS,
      usage: {
        riders: await riderCount(ctx, userId),
        tripsThisMonth: await tripsThisMonth(ctx, userId),
        zones: await zoneCount(ctx, userId),
      },
    };
  },
});

// ─── Internal mutations / queries (called by the Paystack actions) ─────────────

/** Action-callable plan check (actions have no ctx.db). */
export const checkBusiness = internalQuery({
  args: { ownerId: v.id("users") },
  returns: v.boolean(),
  handler: async (ctx, { ownerId }) => {
    return await isBusiness(ctx, ownerId);
  },
});

export const recordSubscriptionPending = internalMutation({
  args: { ownerId: v.id("users"), reference: v.string(), amount: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    await ctx.db.insert("subscriptionPayments", {
      ownerId: args.ownerId,
      reference: args.reference,
      amount: args.amount,
      status: "pending",
    });
    return null;
  },
});

export const listPendingSubscriptionPayments = internalQuery({
  args: { ownerId: v.id("users") },
  returns: v.array(v.string()),
  handler: async (ctx, { ownerId }) => {
    const rows = await ctx.db
      .query("subscriptionPayments")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", ownerId))
      .collect();
    return rows.filter((r) => r.status === "pending").map((r) => r.reference);
  },
});

/** Activate/extend Business for a verified payment. Idempotent per reference. */
export const activateBusiness = internalMutation({
  args: { reference: v.string() },
  returns: v.object({ activated: v.boolean(), currentPeriodEnd: v.number() }),
  handler: async (ctx, { reference }) => {
    const payment = await ctx.db
      .query("subscriptionPayments")
      .withIndex("by_reference", (q) => q.eq("reference", reference))
      .first();
    if (!payment) return { activated: false, currentPeriodEnd: 0 };

    const sub = await ctx.db
      .query("subscriptions")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", payment.ownerId))
      .first();

    // Already processed — return the current period end without extending again.
    if (payment.status === "success") {
      return { activated: false, currentPeriodEnd: sub?.currentPeriodEnd ?? 0 };
    }

    await ctx.db.patch(payment._id, { status: "success" });

    const now = Date.now();
    const base = Math.max(now, sub?.currentPeriodEnd ?? 0);
    const currentPeriodEnd = base + PERIOD_MS;

    if (sub) {
      await ctx.db.patch(sub._id, { plan: "business", currentPeriodEnd, lastPaymentRef: reference });
    } else {
      await ctx.db.insert("subscriptions", {
        ownerId: payment.ownerId,
        plan: "business",
        currentPeriodEnd,
        lastPaymentRef: reference,
      });
    }
    return { activated: true, currentPeriodEnd };
  },
});
