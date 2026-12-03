/**
 * Create the Clerk JWT template Convex expects.
 *
 * `ConvexProviderWithClerk` looks for a token whose `aud` is `convex`; when the
 * default session token lacks it, it requests the template named "convex".
 * The extra claims let `ctx.auth.getUserIdentity()` populate email/name/picture.
 */
import { readFileSync } from "node:fs";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith("#") && line.includes("="))
    .map((line) => {
      const i = line.indexOf("=");
      return [line.slice(0, i), line.slice(i + 1)];
    })
);

const sk = env.CLERK_SECRET_KEY;
if (!sk) {
  console.error("CLERK_SECRET_KEY is not set");
  process.exit(1);
}

const res = await fetch("https://api.clerk.com/v1/jwt_templates", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${sk}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    name: "convex",
    claims: {
      aud: "convex",
      name: "{{user.full_name}}",
      email: "{{user.primary_email_address}}",
      picture: "{{user.image_url}}",
    },
    lifetime: 60,
    allowed_clock_skew: 5,
  }),
});

const body = await res.json();
console.log(
  JSON.stringify(
    {
      status: res.status,
      id: body.id,
      name: body.name,
      claims: body.claims,
      errors: body.errors,
    },
    null,
    2
  )
);
