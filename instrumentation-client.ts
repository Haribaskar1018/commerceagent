import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: "https://bd713836caa142613def008ae8d4b30d@o4512555859116032.ingest.de.sentry.io/4512555895554128",

  // Capture 100% of traces in development and 10% in production.
  // Lower the production rate if traffic grows.
  tracesSampleRate: process.env.NODE_ENV === "development" ? 1.0 : 0.1,

  // Keep prompts, cookies, headers and request bodies out of Sentry. This app
  // drives a signed-in Flipkart session, so error context should stay
  // structural (names, IDs, token counts) rather than personal.
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
    graphQL: { document: false, variables: false },
    genAI: { inputs: false, outputs: false },
    databaseQueryData: false,
    stackFrameVariables: false,
  },
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
