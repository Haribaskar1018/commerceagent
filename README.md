# ShopAgent

An AI shopping agent that browses **Flipkart** in a real browser, researches the four strongest options, explains their features and specs, recommends two, and adds both picks to your cart when Flipkart offers a cart action. You watch every step and take over for login or OTP. It never checks out on its own.

**Live demo:** <https://shopagent-zeta.vercel.app>

[Watch the 65-second demo](demo/shopagent-demo.mp4) · [System architecture](#architecture) · [Screenshots](#screenshots) · [Getting started](#getting-started)

## Table of contents

- [Overview](#overview)
- [Demo](#demo)
  - [Screenshots](#screenshots)
- [Architecture](#architecture)
  - [System diagram](#system-diagram)
  - [Components](#components)
  - [Run lifecycle](#run-lifecycle)
  - [Guardrails](#guardrails)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Environment variables](#environment-variables)
  - [Run locally](#run-locally)
- [Local Chrome runner](#local-chrome-runner)
- [Deployment](#deployment)
  - [Vercel](#vercel)
  - [Convex](#convex)
  - [Free-tier posture](#free-tier-posture)
- [Monitoring](#monitoring)
- [Useful commands](#useful-commands)
- [Status](#status)

## Overview

ShopAgent is a full-stack shopping-agent workspace. Instead of returning a list of links, it drives a real browser through Flipkart with a deterministic, DOM-first loop and streams every step to the workspace.

- **Marketing site** — landing page, product walkthrough, pricing, FAQ, legal pages.
- **Agent workspace** — prompt composer, conversation history, live step timeline, product shortlist, and a side-by-side browser panel with live view.
- **Four options, two picks** — reads up to 40 search listings, opens the top four product pages, extracts highlights and specs, compares them, and recommends two.
- **Cart-aware, checkout-free** — adds both picks to the cart when Flipkart offers an add-to-cart action, reports Buy-now-only listings with a direct link, and never clicks “Buy now” or checks out.
- **Human takeover** — pauses at Flipkart’s login wall; you log in or clear the OTP yourself, then press **Resume agent**. Later runs reuse the saved browser session.
- **Two runners** — Browserbase cloud sessions for the public deployment, and a visible local Chrome window for development.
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

## Architecture

[![ShopAgent system architecture](docs/architecture.png)](docs/architecture.png)

### System diagram

ShopAgent is built in four layers:

- **Experience** — a Next.js 16 App Router app on Vercel serves the marketing site and the Clerk-protected workspace (composer, step timeline, shortlist, live view, and takeover controls).
- **Identity and control plane** — Clerk owns sign-in and sessions; Convex stores conversations, runs, steps, and products, runs the shared agent action in its Node runtime, and pushes updates to the workspace through reactive queries.
- **Browser execution** — the cloud runner drives Browserbase sessions with a live-view URL and a persistent per-user context; the local runner drives visible Chrome on the developer’s machine through `/api/local-run`.
- **Retailer** — Stagehand + Playwright drive Flipkart search, product pages, and cart actions. An optional NVIDIA NIM model phrases comparisons from extracted page facts and covers two recovery paths.

### Components

| Layer | Responsibility | Code |
| --- | --- | --- |
| **Web app** | Marketing site and auth-gated workspace: composer, conversation view, step timeline, product shortlist, live view + takeover controls. | `app/(marketing)`, `app/(app)`, `components/` |
| **Identity** | Clerk owns sign-in / sign-up and sessions. Convex verifies Clerk JWTs (`convex` template) and mirrors users by `clerkId`. | `proxy.ts`, `app/(app)/layout.tsx`, `convex/auth.config.ts`, `convex/lib/auth.ts`, `convex/users.ts` |
| **Control plane** | Reactive queries/mutations, run lifecycle, ownership checks, takeover and cancel flags, watchdog, per-run steps and products, Browserbase context ids. | `convex/schema.ts`, `convex/runs.ts`, `convex/chat.ts`, `convex/conversations.ts`, `convex/contexts.ts` |
| **Agent action** | Shared browser loop: prompt → search URL, rank listings, research four options, choose two, add to cart, pause for human, write summary. | `convex/agent/run.ts`, `convex/agent/flipkart.ts`, `convex/agent/research.ts`, `convex/agent/llm.ts` |
| **Cloud runner** | Browserbase session at 1366×900 with per-user persistent context and a short-lived live-view URL. | `convex/agent/run.ts` (`execute`) |
| **Local runner** | Next.js route that authenticates the Clerk session, claims the run, launches visible Chrome with a persistent profile, and runs the same agent loop. | `app/api/local-run/route.ts` |
| **Monitoring** | Sentry for errors and tracing across client, server, and edge; no replay and no PII payloads. | `instrumentation*.ts`, `sentry.*.config.ts`, `next.config.ts` |

### Run lifecycle

1. **Prompt** — the dashboard creates a conversation and opens `/chat/[id]`; `runs.start` saves the user message, creates a queued run, updates the conversation title, and schedules the agent action (cloud) or leaves the run for the local route.
2. **Claim** — the cloud action `agent.run.execute` marks the run `running`; for local runs, `POST /api/local-run` authenticates the Clerk session and claims the run via `runs.localClaim`.
3. **Browser** — cloud launches Browserbase with a persistent per-user context and attaches a 15-minute live-view URL for the workspace iframe; local opens a visible Chrome window with the profile at `.local-browser/flipkart`.
4. **Search and read** — build a Flipkart search URL from the prompt, read up to 40 product cards from the DOM, and rank them against the request and budget.
5. **Research four** — open the top four product pages and extract highlights and specs. If the DOM returns no cards and `NVIDIA_API_KEY` is set, the model can recover the listing extraction.
6. **Two picks** — `research.ts` turns the extracted page facts into a four-option comparison with a top pick and runner-up. The model, when configured, only phrases facts that were read from Flipkart; without it, the deterministic ranking and summary stand.
7. **Cart or research-only** — unless the prompt asks for research only, add both picks to the cart. Outcomes are `added`, `already-in-cart`, `buy-now-only`, or `failed`. If Flipkart shows a login wall, the run moves to `awaiting_human` and waits for **Resume agent** (5 minutes cloud, 10 minutes local).
8. **Finish** — steps, products, and the summary are saved. The live-view URL is cleared. Cloud sessions close; local Chrome stays open so the shopper can review the cart and pay.

### Guardrails

- **No autonomous checkout** — the agent never clicks “Buy now”, never checks out, and never pays. The human confirms every purchase.
- **Human handles credentials** — login and OTP are typed by the shopper in the browser, never by the model or agent.
- **Ownership everywhere** — every table with `userId` is checked in every function, and each user can have only one active browser run at a time.
- **Watchdog and cancel grace** — a scheduled `runs.reap` watchdog finalizes stuck runs; cancelling gives the agent a 30-second grace window before `forceCancel`.
- **Cookies stay with the provider** — the `contexts` table stores only the Browserbase context id; the cookie jar never leaves Browserbase.
- **Live-view URL is short-lived** — it is attached for the run and cleared when the run ends.
- **Private beta is unmetered** — new runs are not charged; legacy billing and refund fields remain for previously charged runs.

## Tech stack

| Area | Technology |
| --- | --- |
| Framework | Next.js 16 (App Router, Cache Components), React 19, TypeScript 5 |
| Styling and UI | Tailwind CSS v4, shadcn/ui, Base UI |
| Auth | Clerk (`@clerk/nextjs` 7) with a JWT template named `convex` |
| Backend | Convex (reactive queries and mutations, Node actions, scheduler) |
| Browser automation | Stagehand 4 + Playwright, `@browserbasehq/sdk`; optional NVIDIA NIM (`nvidia/nemotron-3.5-lightning-30b-a3b`) for LLM phrasing and recovery |
| Monitoring | Sentry (`@sentry/nextjs` 11): errors and tracing on client, server, and edge |
| Hosting | Vercel Hobby (web), Convex Free (control plane), Browserbase Free (cloud browser), Clerk development instance |

## Project structure

```
.
├── app/
│   ├── (marketing)/          # landing page, pricing, legal pages
│   ├── (app)/                # auth-gated workspace
│   │   ├── dashboard/        # prompt composer
│   │   ├── chat/[id]/        # conversation, steps, shortlist, live view
│   │   ├── settings/
│   │   └── billing/
│   ├── api/local-run/        # local Chrome runner (LOCAL_AGENT=1)
│   ├── sign-in/ sign-up/     # Clerk routes
│   └── layout.tsx ...
├── components/
│   ├── browser/live-view.tsx # iframe preview and takeover controls
│   ├── chat/                 # composer, step timeline
│   ├── products/             # product cards
│   ├── marketing/            # landing sections
│   └── ui/                   # shadcn / Base UI primitives
├── convex/
│   ├── schema.ts             # users, conversations, messages, runs, runSteps, products, retailers, contexts, usageEvents, subscriptions
│   ├── runs.ts               # start, flags, takeover, watchdog, local handshake
│   ├── chat.ts               # one reactive read per conversation screen
│   ├── conversations.ts
│   ├── contexts.ts           # per-user Browserbase context ids
│   ├── users.ts              # Clerk-to-Convex user mirror
│   ├── retailers.ts          # Flipkart adapter row
│   ├── lib/auth.ts           # getCurrentUser / requireUser
│   └── agent/
│       ├── run.ts            # shared runAgent() loop + cloud action
│       ├── flipkart.ts       # prompt parsing, ranking, summary
│       ├── research.ts       # four-option comparison, two picks
│       └── llm.ts            # optional NVIDIA NIM client
├── demo/                     # screen recording, poster, screenshots
├── docs/architecture.png     # system architecture diagram
├── proxy.ts                  # Clerk middleware
├── instrumentation*.ts       # Sentry server/edge registration
├── sentry.*.config.ts
└── next.config.ts            # Sentry wrapper, externalized Stagehand packages
```

## Getting started

### Prerequisites

- Node.js 20+ and npm
- A Clerk application with a JWT template named `convex`
- A Convex deployment (`npx convex dev`)
- A Browserbase account for cloud runs, or local Chrome with `LOCAL_AGENT=1` for local runs
- Optional: an NVIDIA API key for LLM phrasing and recovery
- Optional: a Sentry auth token for source map uploads

### Environment variables

| Variable | Where | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_CONVEX_URL` | Next.js and local runner | Convex deployment URL used by the client and server |
| `NEXT_PUBLIC_CONVEX_SITE_URL` | Next.js (Vercel) | Convex HTTP site URL |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Next.js | Clerk publishable key |
| `CLERK_SECRET_KEY` | Next.js server | Clerk secret key |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | Next.js | `/sign-in` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | Next.js | `/sign-up` |
| `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL` | Next.js | `/` after sign-in |
| `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL` | Next.js | `/` after sign-up |
| `CONVEX_DEPLOYMENT` | Local CLI | Convex dev deployment selector |
| `CLERK_JWT_ISSUER_DOMAIN` | Convex deployment | Clerk Frontend API URL; required by `convex.config.ts` |
| `BROWSERBASE_API_KEY` | Convex deployment | Browserbase cloud sessions |
| `BROWSERBASE_STAGEHAND_EXTENSION_ID` | Convex deployment | Uploaded Stagehand extension used by `browserbase.launch()` |
| `BROWSERBASE_REGION` | Convex deployment | `ap-southeast-1` (default), `us-west-2`, `us-east-1`, or `eu-central-1` |
| `LOCAL_AGENT` | Local `.env.local` only | Set to `1` to enable `/api/local-run` and the local Chrome runner. Never set on Vercel. |
| `NVIDIA_API_KEY` / `NVIDIA_MODEL` | Convex deployment (optional) | Enables NVIDIA NIM phrasing and recovery. Default model: `nvidia/nemotron-3.5-lightning-30b-a3b` |
| `SENTRY_AUTH_TOKEN` | CI / Vercel (optional) | Uploads source maps; events and traces work without it |

Create `.env.local` with the keys for the services you are using. Never commit it.

```bash
# Clerk
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=...
CLERK_SECRET_KEY=...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL=/
NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL=/

# Convex
CONVEX_DEPLOYMENT=...
NEXT_PUBLIC_CONVEX_URL=...
NEXT_PUBLIC_CONVEX_SITE_URL=...

# Local Chrome runner (local development only; never set on Vercel)
LOCAL_AGENT=1

# Optional: NVIDIA NIM (cloud runs read this from the Convex deployment)
NVIDIA_API_KEY=...
NVIDIA_MODEL=nvidia/nemotron-3.5-lightning-30b-a3b

# Optional: Sentry source map uploads (events work without it)
SENTRY_AUTH_TOKEN=...
```

For cloud runs, the same secrets must be set on the Convex deployment:

```bash
npx convex env set CLERK_JWT_ISSUER_DOMAIN https://<your-clerk-frontend-api>
npx convex env set BROWSERBASE_API_KEY ...
npx convex env set BROWSERBASE_STAGEHAND_EXTENSION_ID ...
npx convex env set BROWSERBASE_REGION ap-southeast-1
npx convex env set NVIDIA_API_KEY ...   # optional
```

The Clerk JWT template must be named `convex`.

### Run locally

```bash
npm install
npx convex dev      # terminal 1: syncs convex/ and generates types
npm run dev         # terminal 2: Next.js on http://localhost:3000
```

Open <http://localhost:3000>.

`npm run dev` uses `next dev --webpack`. Webpack is required because Stagehand resolves extension assets with `new URL("../", import.meta.url)`, which Turbopack currently fails to bundle.

With `LOCAL_AGENT=1` in `.env.local`, runs are sent to `/api/local-run` and open a visible Chrome window instead of Browserbase. Without it, local development uses the cloud Browserbase runner.

## Local Chrome runner

The local route at `app/api/local-run/route.ts`:

- authenticates the Clerk session
- mints a short-lived Convex token (15 minutes, long enough for takeover)
- claims the run through `runs.localClaim`
- launches a visible Chrome window with a persistent profile at `.local-browser/flipkart`
- runs the same `runAgent` loop used by the cloud runner, syncing steps, flags, and results through owner-checked local mutations (`localStep`, `localFlags`, `localBeginTakeover`, `localEndTakeover`, `localDone`, `localFail`)

Local Chrome stays open after a successful run so the shopper can review the cart and pay in the window. The Chrome profile is intentionally gitignored because it can contain Flipkart session cookies. The route returns 404 unless `LOCAL_AGENT=1`.

## Deployment

The production deployment is live at <https://shopagent-zeta.vercel.app>. The Vercel project is connected to this GitHub repository: pushing to `master` builds and deploys production, and `npx vercel --prod` deploys the working tree from the CLI.

### Vercel

Set these on the Vercel project for Production and Preview:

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

### Convex

The cloud runner configuration lives on the Convex deployment:

```bash
npx convex env set CLERK_JWT_ISSUER_DOMAIN ...
npx convex env set BROWSERBASE_API_KEY ...
npx convex env set BROWSERBASE_STAGEHAND_EXTENSION_ID ...
npx convex env set BROWSERBASE_REGION ap-southeast-1
npx convex env set NVIDIA_API_KEY ...   # optional
```

The Stagehand browser extension is uploaded to Browserbase once; its ID goes in `BROWSERBASE_STAGEHAND_EXTENSION_ID`. `.vercelignore` keeps `demo/`, `docs/`, local state, and env files out of the Vercel bundle.

### Free-tier posture

The public demo runs on free tiers:

| Service | Current plan | Notes |
| --- | --- | --- |
| Vercel | Hobby | Non-commercial; upgrade to Pro if ShopAgent becomes commercial. |
| Convex | Free | Control plane, reactive queries, and agent actions. |
| Clerk | Development instance | Public sign-up works, but shows a “Development mode” banner and has development usage limits. Move to a production instance before a public launch. |
| Browserbase | Free | **One browser hour in total** (15-minute sessions) — roughly 10–15 demo runs. The Developer plan is $20/mo for 100 hours. Add a run cap before sharing widely. |
| Sentry | Free | Error monitoring and tracing. Source maps are optional via `SENTRY_AUTH_TOKEN`. |
| NVIDIA NIM | Optional | Used only when `NVIDIA_API_KEY` is set; the agent works deterministically without it. |

The deployed app always uses the cloud runner. A visitor signs up with Clerk, gets their own Browserbase context, and can watch the agent work in the live view. Research runs work without a Flipkart login; adding to a cart pauses at Flipkart’s login wall so the visitor can sign in themselves.

## Monitoring

Sentry is set up for the Next.js app through `instrumentation-client.ts`, `sentry.server.config.ts`, `sentry.edge.config.ts`, and `instrumentation.ts`. Error monitoring and tracing are on. Session Replay and User Feedback are intentionally off, and `dataCollection` is limited to structural context: prompts, cookies, headers, and request bodies are not sent.

Set `SENTRY_AUTH_TOKEN` in CI or on Vercel to upload source maps for readable stack traces. Without it, builds still succeed and traces stay minified.

## Useful commands

```bash
npm run dev
npm run lint
npm run build
npx tsc --noEmit
npx convex dev --once
```

## Status

v1 is Flipkart-only and runs as an unmetered private beta. The agent researches four options, recommends two, and adds both to the cart when Flipkart offers a cart action. Listings that only show “Buy now” are reported with a direct product link; the agent never clicks Buy now or checks out.

Before treating the public link as a launch: move Clerk to a production instance, upgrade Browserbase beyond the free hour, add a run cap, and move Vercel to Pro if the project becomes commercial. Additional retailers become adapters in the `retailers` table rather than rewrites.
