# CommerceAgent / ShopAgent

An AI shopping agent that browses Flipkart in a real browser, compares listings, and can add an item to your cart. You watch every step and take over for login or OTP. It never checks out on its own.

## What is in this repo

- **Marketing site** — landing page, product walkthrough, pricing, FAQ, legal pages.
- **Agent workspace** — prompt composer, conversation history, live agent activity, product shortlist, and a side-by-side browser panel.
- **Human takeover** — the run pauses at a Flipkart login wall. You log in or clear the OTP, then press Resume.
- **Two runners**:
  - **Local Chrome** — for development and add-to-cart, because Flipkart gates many cloud IPs. Runs through `/api/local-run` and drives a visible Chrome window with a persistent profile.
  - **Browserbase** — cloud runs with a live-view URL and a persistent per-user context.
- **Convex control plane** — runs, messages, steps, products, ownership checks, takeover flags, cancellation, and a watchdog.
- **Clerk auth** — Clerk owns sign-in; Convex mirrors the user by `clerkId`.
- **Unmetered private beta** — runs do not charge or consume a quota right now. Legacy billing fields remain for old charged runs.

## Stack

- Next.js 16 (App Router, Cache Components)
- TypeScript
- Tailwind CSS v4 via PostCSS
- shadcn/ui and Base UI
- Clerk
- Convex
- Stagehand + Playwright
- Optional NVIDIA NIM fallback (`meta/llama-3.3-70b-instruct`)

## Getting started

```bash
npm install
npx convex dev
npm run dev
```

`npm run dev` uses `next dev --webpack`. Webpack is required because Stagehand resolves extension assets with `new URL("../", import.meta.url)`, which Turbopack currently fails to bundle.

Open <http://localhost:3000>.

## Environment

Create `.env.local` with the keys for the services you are using. Never commit it.

```bash
# Clerk
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=...
CLERK_SECRET_KEY=...

# Convex
NEXT_PUBLIC_CONVEX_URL=...
CONVEX_DEPLOYMENT=...

# Browserbase cloud runs
BROWSERBASE_API_KEY=...
BROWSERBASE_STAGEHAND_EXTENSION_ID=...
BROWSERBASE_REGION=ap-southeast-1

# Local Chrome runner
LOCAL_AGENT=1

# Optional LLM fallback
NVIDIA_API_KEY=...
NVIDIA_MODEL=meta/llama-3.3-70b-instruct
```

For cloud runs, the same secrets must be set on the Convex deployment:

```bash
npx convex env set BROWSERBASE_API_KEY ...
npx convex env set BROWSERBASE_STAGEHAND_EXTENSION_ID ...
npx convex env set NVIDIA_API_KEY ...   # optional
```

The Clerk JWT template must be named `convex`.

## How the agent works

The main path is DOM-first and deterministic:

1. Build a Flipkart search URL from the prompt.
2. Open the search page in a real browser.
3. Read product cards from the DOM.
4. Parse an optional budget, rank products with heuristics, and write a summary.
5. If the prompt asks for a cart, open the top pick and click Add to cart.
6. If a login wall appears, pause the run and wait for the human.

`convex/agent/flipkart.ts` contains the prompt parsing, ranking, and summary logic. `convex/agent/run.ts` contains the shared agent loop used by both the cloud action and the local route.

If `NVIDIA_API_KEY` is set, Stagehand gets an NVIDIA model as an optional fallback for two recovery paths:

- product extraction when the DOM returns no cards
- add-to-cart when the direct selector click fails

Without the key, the agent runs entirely on the deterministic path.

## Local Chrome runner

The local route at `app/api/local-run/route.ts`:

- authenticates the Clerk session
- mints a short-lived Convex token
- claims the run
- launches a visible Chrome window with a persistent profile at `.local-browser/flipkart`
- runs the same `runAgent` loop used by the cloud runner

The Chrome profile is intentionally gitignored because it can contain Flipkart session cookies.

## Useful commands

```bash
npm run dev
npm run lint
npm run build
npx tsc --noEmit
npx convex dev --once
```

## Status

v1 is Flipkart-only. Add-to-cart works through the local Chrome runner. Checkout is intentionally out of scope; the user reviews and pays on Flipkart.
