import { defineSchema, defineTable } from "convex/server";
import { authTables } from "@convex-dev/auth/server";
import { v } from "convex/values";

export default defineSchema({
  ...authTables,

  userProfiles: defineTable({
    userId: v.id("users"),
    role: v.union(v.literal("owner"), v.literal("rider"), v.literal("customer")),
    name: v.string(),
    phone: v.string(),
    profileImageId: v.optional(v.id("_storage")),
    isActive: v.boolean(),
  })
    .index("by_userId", ["userId"])
    .index("by_role", ["role"]),

  riders: defineTable({
    userId: v.id("users"),
    ownerId: v.optional(v.id("users")),
    vehicleType: v.union(
      v.literal("bike"),
      v.literal("scooter"),
      v.literal("car"),
      v.literal("van")
    ),
    licensePlate: v.string(),
    currentLatitude: v.optional(v.number()),
    currentLongitude: v.optional(v.number()),
    status: v.union(v.literal("available"), v.literal("busy"), v.literal("offline")),
    rating: v.number(),
    totalDeliveries: v.number(),
    isActive: v.boolean(),
    // Payout / bank details (Paystack)
    bankName: v.optional(v.string()),
    bankCode: v.optional(v.string()),
    accountNumber: v.optional(v.string()),
    accountName: v.optional(v.string()),
    recipientCode: v.optional(v.string()), // Paystack transfer recipient
    // Secret token used by the rider's background location task to post GPS
    // without a full auth session (headless task can't carry the user's session).
    locationToken: v.optional(v.string()),
  })
    .index("by_userId", ["userId"])
    .index("by_status", ["status"])
    .index("by_ownerId", ["ownerId"])
    .index("by_locationToken", ["locationToken"]),

  fleetInvites: defineTable({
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
  })
    .index("by_code", ["code"])
    .index("by_ownerId", ["ownerId"]),

  customers: defineTable({
    // userId is set when the customer is an app user (signed up with customer role).
    // It is absent for owner-created contacts (recipients who don't use the app).
    userId: v.optional(v.id("users")),
    // ownerId is set for owner-created contacts — scopes them to that business.
    ownerId: v.optional(v.id("users")),
    // name/phone stored directly for owner-created contacts; app users join via userProfiles.
    name: v.optional(v.string()),
    phone: v.optional(v.string()),
    defaultAddress: v.optional(v.string()),
    defaultLatitude: v.optional(v.number()),
    defaultLongitude: v.optional(v.number()),
    savedAddresses: v.array(v.string()),
  })
    .index("by_userId", ["userId"])
    .index("by_ownerId", ["ownerId"]),

  trips: defineTable({
    pickupAddress: v.string(),
    pickupLat: v.number(),
    pickupLng: v.number(),
    dropoffAddress: v.string(),
    dropoffLat: v.number(),
    dropoffLng: v.number(),
    assignedRiderId: v.optional(v.id("riders")),
    customerId: v.id("customers"),
    status: v.union(
      v.literal("pending"),
      v.literal("assigned"),
      v.literal("picked_up"),
      v.literal("in_transit"),
      v.literal("delivered"),
      v.literal("cancelled")
    ),
    pickedUpAt: v.optional(v.number()),
    deliveredAt: v.optional(v.number()),
    distanceKm: v.optional(v.number()),
    estimatedDurationMinutes: v.optional(v.number()),
    actualDurationMinutes: v.optional(v.number()),
    notesToRider: v.optional(v.string()),
    deliveryPhotoId: v.optional(v.id("_storage")),
    // ownerId of the business that created the dispatch — used for per-owner usage counts.
    ownerId: v.optional(v.id("users")),
    // Pricing / payout
    deliveryZoneId: v.optional(v.id("deliveryZones")),
    riderFee: v.optional(v.number()),     // agreed rider pay (Naira) for this trip
    riderPaidAt: v.optional(v.number()),  // set when the rider has been paid for this trip
  })
    .index("by_status", ["status"])
    .index("by_customerId", ["customerId"])
    .index("by_assignedRiderId", ["assignedRiderId"])
    .index("by_ownerId", ["ownerId"]),

  notifications: defineTable({
    userId: v.id("users"),
    tripId: v.optional(v.id("trips")),
    type: v.union(
      v.literal("dispatch"),
      v.literal("status_update"),
      v.literal("customer_message")
    ),
    message: v.string(),
    isRead: v.boolean(),
  })
    .index("by_userId", ["userId"])
    .index("by_userId_and_isRead", ["userId", "isRead"]),

  wallets: defineTable({
    ownerId: v.id("users"),
    balance: v.number(), // Naira
  }).index("by_ownerId", ["ownerId"]),

  walletFundings: defineTable({
    ownerId: v.id("users"),
    reference: v.string(),
    amount: v.number(), // Naira
    status: v.union(v.literal("pending"), v.literal("success"), v.literal("failed")),
  })
    .index("by_reference", ["reference"])
    .index("by_ownerId", ["ownerId"]),

  deliveryZones: defineTable({
    ownerId: v.id("users"),
    name: v.string(),
    fee: v.number(), // rider pay for a delivery in this zone, in Naira
    isActive: v.boolean(),
  }).index("by_ownerId", ["ownerId"]),

  payments: defineTable({
    ownerId: v.id("users"),
    riderId: v.id("riders"),
    amount: v.number(),
    currency: v.string(),
    note: v.optional(v.string()),
    status: v.union(v.literal("pending"), v.literal("paid")),
    paidAt: v.optional(v.number()),
    tripId: v.optional(v.id("trips")),
  })
    .index("by_ownerId", ["ownerId"])
    .index("by_riderId", ["riderId"]),

  // One row per owner. Absent row (or expired period) means Free tier.
  subscriptions: defineTable({
    ownerId: v.id("users"),
    plan: v.union(v.literal("free"), v.literal("business")),
    currentPeriodEnd: v.optional(v.number()), // ms; Business is active while now < this
    lastPaymentRef: v.optional(v.string()),
  }).index("by_ownerId", ["ownerId"]),

  // Paystack charges for plan upgrades (mirrors walletFundings).
  subscriptionPayments: defineTable({
    ownerId: v.id("users"),
    reference: v.string(),
    amount: v.number(), // Naira
    status: v.union(v.literal("pending"), v.literal("success"), v.literal("failed")),
  })
    .index("by_reference", ["reference"])
    .index("by_ownerId", ["ownerId"]),
});
