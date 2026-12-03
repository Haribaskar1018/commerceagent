import { clerkMiddleware } from "@clerk/nextjs/server";

/**
 * Installs Clerk's session handling on every matched request. Authorization is
 * enforced in the `(app)` server layout, which checks `auth()` before rendering
 * any protected data. Path matching is deliberately not the security boundary:
 * it can diverge from how Next.js routes requests.
 */
export default clerkMiddleware();

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
