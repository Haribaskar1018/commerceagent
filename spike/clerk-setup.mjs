/**
 * One-off Clerk inspection helper.
 *
 * Reads keys from .env.local without printing them, derives the Frontend API
 * URL from the publishable key, and lists existing JWT templates.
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

const pk = env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
const sk = env.CLERK_SECRET_KEY;

if (!pk || !sk) {
  console.log(JSON.stringify({ ok: false, reason: "missing keys" }));
  process.exit(1);
}

const encoded = pk.replace(/^pk_(test|live)_/, "");
const decoded = Buffer.from(encoded, "base64").toString("utf8").replace(/\$$/, "");
const issuer = `https://${decoded}`;

async function api(path) {
  const res = await fetch(`https://api.clerk.com/v1${path}`, {
    headers: { Authorization: `Bearer ${sk}` },
  });
  return { status: res.status, body: await res.json() };
}

const instance = await api("/instance");
const templates = await api("/jwt_templates");

console.log(
  JSON.stringify(
    {
      issuer,
      instance: {
        status: instance.status,
        environment_type: instance.body?.environment_type,
        id: instance.body?.id,
      },
      templates: {
        status: templates.status,
        names: Array.isArray(templates.body)
          ? templates.body.map((t) => ({ id: t.id, name: t.name }))
          : templates.body,
      },
    },
    null,
    2
  )
);
