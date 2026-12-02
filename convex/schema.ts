import { defineSchema, defineTable } from "convex/server";
import { authTables } from "@convex-dev/auth/server";
import { v } from "convex/values";

/**
 * ShopAgent schema. Mirrors plan §5.
 *
 * Rules that shape this file:
 * - `usageEvents` is the ledger; `users.runsRemaining` is a cached projection
 *   written in the same mutation.
 * - `products` belongs to a run, not a global catalog.
 * - Every table with `userId` is checked for ownership in every function.
 */
const schema = defineSchema({
  ...authTables,

  // Override the auth `users` table to carry product fields alongside the
  // fields Convex Auth requires. Keep the auth fields exactly as declared by
  // authTables, or sign-in breaks.
  users: defineTable({
    name: v.optional(v.string()),
    image: v.optional(v.string()),
    email: v.optional(v.string()),
    emailVerificationTime: v.optional(v.number()),
    phone: v.optional(v.string()),
    phoneVerificationTime: v.optional(v.number()),
    isAnonymous: v.optional(v.boolean()),

    plan: v.optional(
      v.union(v.literal("free"), v.literal("plus"), v.literal("pro"))
    ),
    /** Cached projection of the usage ledger. Never the source of truth. */
    runsRemaining: v.optional(v.number()),
    freeRunsUsed: v.optional(v.number()),
    razorpayCustomerId: v.optional(v.string()),
    createdAt: v.optional(v.number()),
    deletedAt: v.optional(v.number()),
  }).index("email", ["email"]),

  conversations: defineTable({
    userId: v.id("users"),
    title: v.string(),
    retailerId: v.optional(v.id("retailers")),
    lastMessageAt: v.number(),
    archived: v.optional(v.boolean()),
  })
    .index("by_user", ["userId"])
    .index("by_user_last_message", ["userId", "lastMessageAt"]),

  messages: defineTable({
    conversationId: v.id("conversations"),
    role: v.union(v.literal("user"), v.literal("assistant"), v.literal("system")),
    content: v.string(),
    runId: v.optional(v.id("runs")),
    createdAt: v.number(),
  }).index("by_conversation", ["conversationId", "createdAt"]),

  runs: defineTable({
    conversationId: v.id("conversations"),
    userId: v.id("users"),
    status: v.union(
      v.literal("queued"),
      v.literal("running"),
      v.literal("awaiting_human"),
      v.literal("done"),
      v.literal("failed"),
      v.literal("cancelled")
    ),
    prompt: v.string(),
    startedAt: v.optional(v.number()),
    endedAt: v.optional(v.number()),
    stepCount: v.optional(v.number()),
    costEstimate: v.optional(v.number()),
    errorCode: v.optional(v.string()),
    providerSessionId: v.optional(v.string()),
    /** Live-view URL is short-lived and never logged or persisted long-term. */
    liveViewUrl: v.optional(v.string()),
  })
    .index("by_conversation", ["conversationId"])
    .index("by_user", ["userId"])
    .index("by_status", ["status"]),

  runSteps: defineTable({
    runId: v.id("runs"),
    index: v.number(),
    type: v.union(
      v.literal("navigate"),
      v.literal("search"),
      v.literal("extract"),
      v.literal("click"),
      v.literal("type"),
      v.literal("screenshot"),
      v.literal("human_takeover"),
      v.literal("done")
    ),
    summary: v.string(),
    screenshotUrl: v.optional(v.string()),
    durationMs: v.optional(v.number()),
  }).index("by_run", ["runId", "index"]),

  products: defineTable({
    runId: v.id("runs"),
    retailerId: v.id("retailers"),
    externalId: v.string(),
    title: v.string(),
    price: v.number(),
    mrp: v.optional(v.number()),
    currency: v.string(),
    imageUrl: v.optional(v.string()),
    productUrl: v.string(),
    rating: v.optional(v.number()),
    reviewCount: v.optional(v.number()),
    inStock: v.optional(v.boolean()),
    sponsored: v.optional(v.boolean()),
    rank: v.optional(v.number()),
    rationale: v.optional(v.string()),
  })
    .index("by_run", ["runId"])
    .index("by_run_rank", ["runId", "rank"]),

  retailers: defineTable({
    name: v.string(),
    domain: v.string(),
    adapterKey: v.string(),
    enabled: v.boolean(),
  }).index("by_adapter", ["adapterKey"]),

  contexts: defineTable({
    userId: v.id("users"),
    retailerId: v.id("retailers"),
    /** AES-GCM encrypted envelope. Never a raw cookie jar or password. */
    providerContextId: v.string(),
    lastUsedAt: v.number(),
    expiresAt: v.optional(v.number()),
  }).index("by_user_retailer", ["userId", "retailerId"]),

  usageEvents: defineTable({
    userId: v.id("users"),
    runId: v.optional(v.id("runs")),
    kind: v.union(
      v.literal("run"),
      v.literal("topup"),
      v.literal("refund"),
      v.literal("grant")
    ),
    delta: v.number(),
    balanceAfter: v.number(),
    note: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_user", ["userId", "createdAt"])
    .index("by_run", ["runId"]),

  subscriptions: defineTable({
    userId: v.id("users"),
    plan: v.union(v.literal("plus"), v.literal("pro")),
    status: v.union(
      v.literal("active"),
      v.literal("pending"),
      v.literal("cancelled"),
      v.literal("expired")
    ),
    currentPeriodEnd: v.optional(v.number()),
    providerSubId: v.optional(v.string()),
  }).index("by_user", ["userId"]),
});

export default schema;
