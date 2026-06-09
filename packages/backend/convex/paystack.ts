import { action } from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import { BUSINESS_PRICE } from "./subscriptions";

function key(): string {
  const k = process.env.PAYSTACK_SECRET_KEY;
  if (!k) throw new Error("PAYSTACK_SECRET_KEY is not set on the deployment");
  return k;
}

const PAYSTACK = "https://api.paystack.co";

// Convex Auth's identity.subject is "userId|sessionId" — take just the user id.
function userIdFromSubject(subject: string): Id<"users"> {
  return subject.split("|")[0] as Id<"users">;
}

// ─── Wallet funding ───────────────────────────────────────────────────────────

export const initializeFunding = action({
  args: { amount: v.number(), callbackUrl: v.optional(v.string()) }, // Naira
  returns: v.object({ authorizationUrl: v.string(), reference: v.string() }),
  handler: async (ctx, { amount, callbackUrl }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");
    if (amount < 100) throw new Error("Minimum funding is ₦100");

    const ownerId = userIdFromSubject(identity.subject);
    const business: boolean = await ctx.runQuery(internal.subscriptions.checkBusiness, { ownerId });
    if (!business) {
      throw new Error("UPGRADE_REQUIRED: Wallet funding is a Business feature. Upgrade to unlock it.");
    }
    const dbEmail: string | null = await ctx.runQuery(internal.wallet.getUserEmail, { userId: ownerId });
    const email =
      (typeof identity.email === "string" && identity.email.includes("@") ? identity.email : null) ??
      dbEmail ??
      `velo-${ownerId}@velo.app`;

    const res = await fetch(`${PAYSTACK}/transaction/initialize`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        amount: Math.round(amount * 100), // kobo
        ...(callbackUrl ? { callback_url: callbackUrl } : {}),
      }),
    });
    const data = (await res.json()) as any;
    if (!data.status) throw new Error(data.message ?? "Failed to start payment");

    const reference = data.data.reference as string;
    await ctx.runMutation(internal.wallet.recordFundingPending, {
      ownerId,
      reference,
      amount: Math.round(amount),
    });
    return { authorizationUrl: data.data.authorization_url as string, reference };
  },
});

/** Re-verify any pending funding attempts and credit successful ones. */
export const reconcileFundings = action({
  args: {},
  returns: v.object({ credited: v.number(), amount: v.number() }),
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return { credited: 0, amount: 0 };
    const ownerId = userIdFromSubject(identity.subject);
    const refs: string[] = await ctx.runQuery(internal.wallet.listPendingFundings, { ownerId });

    let credited = 0;
    let amount = 0;
    for (const reference of refs) {
      const res = await fetch(`${PAYSTACK}/transaction/verify/${reference}`, {
        headers: { Authorization: `Bearer ${key()}` },
      });
      const data = (await res.json()) as any;
      if (data.status && data.data?.status === "success") {
        const r: { credited: boolean; amount: number } = await ctx.runMutation(
          internal.wallet.creditWallet,
          { reference }
        );
        if (r.credited) { credited++; amount += r.amount; }
      }
    }
    return { credited, amount };
  },
});

export const verifyFunding = action({
  args: { reference: v.string() },
  returns: v.object({ success: v.boolean(), amount: v.number() }),
  handler: async (ctx, { reference }) => {
    const res = await fetch(`${PAYSTACK}/transaction/verify/${reference}`, {
      headers: { Authorization: `Bearer ${key()}` },
    });
    const data = (await res.json()) as any;
    if (!data.status || data.data?.status !== "success") {
      return { success: false, amount: 0 };
    }
    const result: { credited: boolean; amount: number } = await ctx.runMutation(
      internal.wallet.creditWallet,
      { reference }
    );
    return { success: true, amount: result.amount };
  },
});

// ─── Bank helpers (used by rider bank-details flow in Part 3b) ────────────────

export const listBanks = action({
  args: {},
  returns: v.array(v.object({ name: v.string(), code: v.string() })),
  handler: async () => {
    const res = await fetch(`${PAYSTACK}/bank?country=nigeria&perPage=100`, {
      headers: { Authorization: `Bearer ${key()}` },
    });
    const data = (await res.json()) as any;
    if (!data.status) return [];
    return (data.data ?? []).map((b: any) => ({ name: b.name as string, code: b.code as string }));
  },
});

export const resolveAccount = action({
  args: { accountNumber: v.string(), bankCode: v.string() },
  returns: v.union(v.object({ accountName: v.string() }), v.null()),
  handler: async (_ctx, { accountNumber, bankCode }) => {
    const res = await fetch(
      `${PAYSTACK}/bank/resolve?account_number=${accountNumber}&bank_code=${bankCode}`,
      { headers: { Authorization: `Bearer ${key()}` } }
    );
    const data = (await res.json()) as any;
    if (!data.status) return null;
    return { accountName: data.data.account_name as string };
  },
});

/**
 * Resolve the account, create a Paystack transfer recipient, and save it on the rider.
 * Called by the rider from their payout screen.
 */
export const setupRiderPayout = action({
  args: { bankName: v.string(), bankCode: v.string(), accountNumber: v.string() },
  returns: v.object({ accountName: v.string() }),
  handler: async (ctx, { bankName, bankCode, accountNumber }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    // 1. Resolve to confirm the account name
    const resolveRes = await fetch(
      `${PAYSTACK}/bank/resolve?account_number=${accountNumber}&bank_code=${bankCode}`,
      { headers: { Authorization: `Bearer ${key()}` } }
    );
    const resolveData = (await resolveRes.json()) as any;
    if (!resolveData.status) throw new Error(resolveData.message ?? "Could not verify account number");
    const accountName = resolveData.data.account_name as string;

    // 2. Create a transfer recipient
    const recRes = await fetch(`${PAYSTACK}/transferrecipient`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "nuban",
        name: accountName,
        account_number: accountNumber,
        bank_code: bankCode,
        currency: "NGN",
      }),
    });
    const recData = (await recRes.json()) as any;
    if (!recData.status) throw new Error(recData.message ?? "Could not create payout recipient");
    const recipientCode = recData.data.recipient_code as string;

    // 3. Save on the rider
    await ctx.runMutation(internal.riders.setBankDetails, {
      userId: userIdFromSubject(identity.subject),
      bankName,
      bankCode,
      accountNumber,
      accountName,
      recipientCode,
    });

    return { accountName };
  },
});

// ─── Rider payout transfer ────────────────────────────────────────────────────

export const payRiderTransfer = action({
  args: { riderId: v.id("riders"), tripIds: v.array(v.id("trips")) },
  returns: v.object({ paid: v.boolean(), amount: v.number() }),
  handler: async (ctx, { riderId, tripIds }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");
    const ownerId = userIdFromSubject(identity.subject);

    const business: boolean = await ctx.runQuery(internal.subscriptions.checkBusiness, { ownerId });
    if (!business) {
      throw new Error("UPGRADE_REQUIRED: Automatic payouts are a Business feature. Settle riders manually or upgrade.");
    }

    const info: {
      total: number;
      recipientCode: string | null;
      riderName: string;
      balance: number;
    } = await ctx.runQuery(internal.payments.preparePayout, { ownerId, riderId, tripIds });

    if (info.total <= 0) throw new Error("Nothing to settle for this rider");
    if (!info.recipientCode) {
      throw new Error(`${info.riderName} hasn't added a payout account yet.`);
    }
    if (info.balance < info.total) {
      const short = info.total - info.balance;
      throw new Error(`Insufficient wallet balance. Fund at least ₦${short.toLocaleString("en")} more.`);
    }

    const res = await fetch(`${PAYSTACK}/transfer`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        source: "balance",
        amount: Math.round(info.total * 100), // kobo
        recipient: info.recipientCode,
        reason: `Velo delivery payout (${tripIds.length})`,
      }),
    });
    const data = (await res.json()) as any;
    if (!data.status) throw new Error(data.message ?? "Transfer failed");
    const status = data.data?.status as string | undefined;
    if (status === "failed" || status === "abandoned" || status === "reversed") {
      throw new Error(`Transfer ${status}. No money was sent.`);
    }

    // success / pending(otp) → record the settlement
    await ctx.runMutation(internal.payments.finalizePayout, {
      ownerId,
      riderId,
      tripIds,
      amount: info.total,
      transferRef: data.data?.transfer_code as string | undefined,
    });
    return { paid: true, amount: info.total };
  },
});

// ─── Subscription (Business plan) upgrade ─────────────────────────────────────

export const initializeSubscription = action({
  args: { callbackUrl: v.optional(v.string()) },
  returns: v.object({ authorizationUrl: v.string(), reference: v.string() }),
  handler: async (ctx, { callbackUrl }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const ownerId = userIdFromSubject(identity.subject);
    const dbEmail: string | null = await ctx.runQuery(internal.wallet.getUserEmail, { userId: ownerId });
    const email =
      (typeof identity.email === "string" && identity.email.includes("@") ? identity.email : null) ??
      dbEmail ??
      `velo-${ownerId}@velo.app`;

    const res = await fetch(`${PAYSTACK}/transaction/initialize`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        amount: Math.round(BUSINESS_PRICE * 100), // kobo
        ...(callbackUrl ? { callback_url: callbackUrl } : {}),
      }),
    });
    const data = (await res.json()) as any;
    if (!data.status) throw new Error(data.message ?? "Failed to start payment");

    const reference = data.data.reference as string;
    await ctx.runMutation(internal.subscriptions.recordSubscriptionPending, {
      ownerId,
      reference,
      amount: BUSINESS_PRICE,
    });
    return { authorizationUrl: data.data.authorization_url as string, reference };
  },
});

export const verifySubscription = action({
  args: { reference: v.string() },
  returns: v.object({ success: v.boolean(), currentPeriodEnd: v.number() }),
  handler: async (ctx, { reference }) => {
    const res = await fetch(`${PAYSTACK}/transaction/verify/${reference}`, {
      headers: { Authorization: `Bearer ${key()}` },
    });
    const data = (await res.json()) as any;
    if (!data.status || data.data?.status !== "success") {
      return { success: false, currentPeriodEnd: 0 };
    }
    const result: { activated: boolean; currentPeriodEnd: number } = await ctx.runMutation(
      internal.subscriptions.activateBusiness,
      { reference }
    );
    return { success: true, currentPeriodEnd: result.currentPeriodEnd };
  },
});

/** Re-verify any pending upgrade attempts and activate successful ones. */
export const reconcileSubscription = action({
  args: {},
  returns: v.object({ activated: v.boolean(), currentPeriodEnd: v.number() }),
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return { activated: false, currentPeriodEnd: 0 };
    const ownerId = userIdFromSubject(identity.subject);
    const refs: string[] = await ctx.runQuery(internal.subscriptions.listPendingSubscriptionPayments, { ownerId });

    let activated = false;
    let currentPeriodEnd = 0;
    for (const reference of refs) {
      const res = await fetch(`${PAYSTACK}/transaction/verify/${reference}`, {
        headers: { Authorization: `Bearer ${key()}` },
      });
      const data = (await res.json()) as any;
      if (data.status && data.data?.status === "success") {
        const r: { activated: boolean; currentPeriodEnd: number } = await ctx.runMutation(
          internal.subscriptions.activateBusiness,
          { reference }
        );
        if (r.activated) { activated = true; currentPeriodEnd = r.currentPeriodEnd; }
      }
    }
    return { activated, currentPeriodEnd };
  },
});
