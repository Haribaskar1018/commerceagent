import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

/**
 * ShopAgent schema. Mirrors plan §5.
 *
 * Identity comes from Clerk. `users.clerkId` is Clerk's stable `subject`, not
 * an email address: emails change, subjects do not.
 *
 * Rules that shape this file:
 * - `usageEvents` is the ledger; `users.runsRemaining` is a cached projection
 *   written in the same mutation.
 * - `products` belongs to a run, not a global catalog.
 * - Every table with `userId` is checked for ownership in every function.
 */
const schema = defineSchema({
  users: defineTable({
    clerkId: v.string(),
    email: v.optional(v.string()),
    name: v.optional(v.string()),
    image: v.optional(v.string()),

    plan: v.union(v.literal("free"), v.literal("plus"), v.literal("pro")),
    /** Cached projection of the usage ledger. Never the source of truth. */
    runsRemaining: v.number(),
    freeRunsUsed: v.number(),
    razorpayCustomerId: v.optional(v.string()),
    createdAt: v.number(),
    deletedAt: v.optional(v.number()),
  })
    .index("by_clerk_id", ["clerkId"])
    .index("by_email", ["email"]),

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
    /**
     * Browser runs open a real browser and cost a run. Chat runs answer from
     * data already in the conversation (comparisons) and are always free.
     */
    kind: v.optional(v.union(v.literal("browser"), v.literal("chat"))),
    /** Cloud Browserbase or Chrome on the user's own machine. */
    runner: v.optional(v.union(v.literal("cloud"), v.literal("local"))),
    prompt: v.string(),
    startedAt: v.optional(v.number()),
    endedAt: v.optional(v.number()),
    stepCount: v.optional(v.number()),
    costEstimate: v.optional(v.number()),
    errorCode: v.optional(v.string()),
    providerSessionId: v.optional(v.string()),
    /** Live-view URL is short-lived and never logged or persisted long-term. */
    liveViewUrl: v.optional(v.string()),
    /** Billing fields. `chargedAt` never moves; `refundedAt` is idempotency. */
    chargedAt: v.optional(v.number()),
    refundedAt: v.optional(v.number()),
    /** Human takeover handshake, set by the UI and polled by the run action. */
    resumeRequestedAt: v.optional(v.number()),
    cancelRequestedAt: v.optional(v.number()),
  })
    .index("by_conversation", ["conversationId"])
    .index("by_user", ["userId"])
    .index("by_user_status", ["userId", "status"])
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
    /** Short feature bullets written from the product page, not invented. */
    features: v.optional(v.array(v.string())),
    /** "Name: Value" lines read from the specifications panel. */
    specs: v.optional(v.array(v.string())),
    /** True for the two picks the agent recommends and carts. */
    recommended: v.optional(v.boolean()),
    /** What happened when the agent tried to cart this pick. */
    cartOutcome: v.optional(
      v.union(
        v.literal("added"),
        v.literal("already-in-cart"),
        v.literal("buy-now-only"),
        v.literal("failed")
      )
    ),
  })
    .index("by_run", ["runId"])
    .index("by_run_rank", ["runId", "rank"]),

  /**
   * A read-only public link to one finished run's shortlist. The token is
   * generated by the owner's browser and is the only way to read the share;
   * revoking deletes the row. No cart contents or account details are shared.
   */
  shares: defineTable({
    token: v.string(),
    runId: v.id("runs"),
    conversationId: v.id("conversations"),
    userId: v.id("users"),
    createdAt: v.number(),
  })
    .index("by_token", ["token"])
    .index("by_run", ["runId"])
    .index("by_user", ["userId"]),

  retailers: defineTable({
    name: v.string(),
    domain: v.string(),
    adapterKey: v.string(),
    enabled: v.boolean(),
  }).index("by_adapter", ["adapterKey"]),

  contexts: defineTable({
    userId: v.id("users"),
    retailerId: v.id("retailers"),
    /** Encrypted envelope. Never a raw cookie jar or password. */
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
