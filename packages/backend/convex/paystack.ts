import { action } from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";

function key(): string {
  const k = process.env.PAYSTACK_SECRET_KEY;
  if (!k) throw new Error("PAYSTACK_SECRET_KEY is not set on the deployment");
  return k;
}

const PAYSTACK = "https://api.paystack.co";

// ─── Wallet funding ───────────────────────────────────────────────────────────

export const initializeFunding = action({
  args: { amount: v.number() }, // Naira
  returns: v.object({ authorizationUrl: v.string(), reference: v.string() }),
  handler: async (ctx, { amount }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");
    if (amount < 100) throw new Error("Minimum funding is ₦100");

    const email = identity.email ?? `owner-${identity.subject}@velo.app`;
    const res = await fetch(`${PAYSTACK}/transaction/initialize`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json" },
      body: JSON.stringify({ email, amount: Math.round(amount * 100) }), // kobo
    });
    const data = (await res.json()) as any;
    if (!data.status) throw new Error(data.message ?? "Failed to start payment");

    const reference = data.data.reference as string;
    await ctx.runMutation(internal.wallet.recordFundingPending, {
      ownerId: identity.subject as Id<"users">,
      reference,
      amount: Math.round(amount),
    });
    return { authorizationUrl: data.data.authorization_url as string, reference };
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
      userId: identity.subject as Id<"users">,
      bankName,
      bankCode,
      accountNumber,
      accountName,
      recipientCode,
    });

    return { accountName };
  },
});
