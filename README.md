# CommerceAgent / ShopAgent

An AI shopping agent that browses Flipkart in a real browser, researches the four strongest options, explains their features and specs, recommends two, and adds both picks to your cart. You watch every step and take over for login or OTP. It never checks out on its own.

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

## Demo

▶ **[Watch the 65-second screen recording (MP4)](demo/shopagent-demo.mp4)**

[![Watch the ShopAgent demo](demo/shopagent-demo-poster.png)](demo/shopagent-demo.mp4)

A short walkthrough of the live app: the landing page, the dashboard, a real Browserbase run against Flipkart, and the final four-option comparison with two picks. Recorded from <https://shopagent-zeta.vercel.app>.

### Screenshots

| Landing page | Dashboard — describe what to buy |
| :---: | :---: |
| [![Landing page](demo/screenshots/01-landing.png)](demo/screenshots/01-landing.png) | [![Dashboard prompt composer](demo/screenshots/02-dashboard.png)](demo/screenshots/02-dashboard.png) |
| **Live Browserbase run on Flipkart** | **Four researched options, two picks** |
| [![Live Flipkart run in the browser panel](demo/screenshots/03-live-flipkart-run.png)](demo/screenshots/03-live-flipkart-run.png) | [![Shortlist with two picks](demo/screenshots/04-shortlist.png)](demo/screenshots/04-shortlist.png) |

## Stack

- Next.js 16 (App Router, Cache Components)
- TypeScript
- Tailwind CSS v4 via PostCSS
- shadcn/ui and Base UI
- Clerk
- Convex
- Stagehand + Playwright
- Optional NVIDIA NIM comparison and recovery paths (`nvidia/nemotron-3.5-lightning-30b-a3b`)

## Getting started

```bash
npm install
npx convex dev
npm run dev
```

`npm run dev` uses `next dev --webpack`. Webpack is required because Stagehand resolves extension assets with `new URL("../", import.meta.url)`, which Turbopack currently fails to bundle.

Open <http://localhost:3000>.

## Live demo

<https://shopagent-zeta.vercel.app>

The deployed app always uses the cloud runner. A visitor signs up with Clerk, gets their own Browserbase context, and can watch the agent work in the live view. Research runs work without a Flipkart login; adding to a cart pauses at Flipkart's login wall so the visitor can sign in themselves.

The demo runs on free tiers: Vercel Hobby, Convex Free, Clerk Hobby, and Browserbase Free. Browserbase includes **one browser hour in total** on the free plan (15 minutes per session), which is roughly 10–15 demo runs. Clerk's current instance is a development instance, so it shows a development banner and has development usage limits. Upgrade Browserbase and move Clerk to a production instance before treating the link as a public launch.

## Deploying

The Vercel project is connected to this GitHub repository. Pushing to `master` builds and deploys production; `npx vercel --prod` deploys the working tree from the CLI.

Set these on the Vercel project (Production and Preview):

```bash
NEXT_PUBLIC_CONVEX_URL=...
NEXT_PUBLIC_CONVEX_SITE_URL=...
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL=/
NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL=/
CLERK_SECRET_KEY=...
```

Do **not** set `LOCAL_AGENT` on Vercel: the public deployment must use Browserbase, not a Chrome window on the server. Browserbase, NVIDIA, and Clerk JWT settings stay on the Convex deployment.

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

# Optional LLM comparison and recovery
NVIDIA_API_KEY=...
NVIDIA_MODEL=nvidia/nemotron-3.5-lightning-30b-a3b

# Optional Sentry source map uploads (events work without it)
SENTRY_AUTH_TOKEN=...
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
3. Read product cards from the DOM and rank the strongest matches.
4. Open the top four product pages and extract their highlights and specifications.
5. Compare the four, write feature bullets and a verdict for each, and choose the two best fits.
6. Add both picks to the cart, unless the prompt explicitly asks for research only. If a listing only offers “Buy now”, leave it out of the cart, report why, and link the product instead of starting checkout.
7. If a login wall appears, pause the run and wait for the human.

`convex/agent/flipkart.ts` contains the prompt parsing, ranking, and summary logic. `convex/agent/research.ts` turns the extracted page facts into the four-option comparison and two recommendations. `convex/agent/run.ts` contains the shared agent loop used by both the cloud action and the local route.

If `NVIDIA_API_KEY` is set, the model phrases the comparison from the facts already read from Flipkart, so it cannot invent a specification. Its JSON is pruned to Stagehand's schema before validation (with one corrective retry if a required field is missing). It is also the fallback for two recovery paths:

- product extraction when the DOM returns no cards
- add-to-cart when the direct selector click fails

Without the key, the agent runs on the deterministic ranking and page data.

## Local Chrome runner

The local route at `app/api/local-run/route.ts`:

- authenticates the Clerk session
- mints a short-lived Convex token
- claims the run
- launches a visible Chrome window with a persistent profile at `.local-browser/flipkart`
- runs the same `runAgent` loop used by the cloud runner

The Chrome profile is intentionally gitignored because it can contain Flipkart session cookies.

## Monitoring

Sentry is set up for the Next.js app through `instrumentation-client.ts`, `sentry.server.config.ts`, `sentry.edge.config.ts` and `instrumentation.ts`. Error monitoring and tracing are on. Session Replay and User Feedback are intentionally off, and `dataCollection` is limited to structural context: prompts, cookies, headers and request bodies are not sent.

Set `SENTRY_AUTH_TOKEN` in CI to upload source maps for readable stack traces. Without it, builds still succeed and traces stay minified.

## Useful commands

```bash
npm run dev
npm run lint
npm run build
npx tsc --noEmit
npx convex dev --once
```

## Status

v1 is Flipkart-only. The local Chrome runner researches four options, recommends two, and adds both to the cart when Flipkart offers a cart action. Listings that only show “Buy now” are reported with a direct product link; the agent never clicks Buy now or checks out.
