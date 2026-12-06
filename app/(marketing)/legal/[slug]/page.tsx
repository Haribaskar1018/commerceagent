import type { Metadata } from "next";
import { notFound } from "next/navigation";

const docs = {
  terms: {
    title: "Terms of Service",
    intro:
      "These are working terms for a private beta, not a finished legal document.",
    sections: [
      {
        h: "What ShopAgent is",
        p: "ShopAgent is an automated shopping assistant. It browses retailer websites on your behalf, presents options, and can add items to a cart. It never completes a purchase without your explicit confirmation.",
      },
      {
        h: "Runs and refunds",
        p: "A run is one delegated job. During the private beta, runs are unmetered. When paid runs open, a run will be consumed when a job starts, and a failed run will be refunded to your balance automatically. Runs do not expire.",
      },
      {
        h: "Acceptable use",
        p: "Use ShopAgent for personal shopping. Do not use it to scrape at scale, to place orders for resale, or to circumvent a retailer's access controls.",
      },
      {
        h: "Third-party sites",
        p: "Prices, availability, and product details come from retailer websites and may change or be wrong. ShopAgent is not affiliated with Flipkart. Product data belongs to its respective owners.",
      },
      {
        h: "Liability",
        p: "During beta the service is provided as-is. Verify price and product details on the retailer's site before paying.",
      },
    ],
  },
  privacy: {
    title: "Privacy Policy",
    intro:
      "What we store, why, and what we deliberately do not store.",
    sections: [
      {
        h: "What we store",
        p: "Your account email and name, your conversations and their messages, a record of runs and the steps taken, and a usage ledger for billing.",
      },
      {
        h: "What we never store",
        p: "Your retailer passwords. When you log in during a takeover, the session lives in the browser provider. We keep only an encrypted reference to it, which you can delete at any time.",
      },
      {
        h: "Session data",
        p: "Browser sessions are short-lived and released after each run. Live-view URLs are generated per session and are not written to logs.",
      },
      {
        h: "Payments",
        p: "Payments are processed by Razorpay. We never see or store card numbers or UPI credentials; we receive only a payment status and an identifier.",
      },
      {
        h: "Your controls",
        p: "You can export your conversations, forget saved retailer logins, and delete your account. Deletion removes conversations, runs, and product records.",
      },
    ],
  },
} as const;

type Slug = keyof typeof docs;

export function generateStaticParams() {
  return Object.keys(docs).map((slug) => ({ slug }));
}

export async function generateMetadata(
  props: PageProps<"/legal/[slug]">
): Promise<Metadata> {
  const { slug } = await props.params;
  const doc = docs[slug as Slug];
  if (!doc) return { title: "Not found" };
  return { title: doc.title, description: doc.intro };
}

export default async function LegalPage(props: PageProps<"/legal/[slug]">) {
  const { slug } = await props.params;
  const doc = docs[slug as Slug];
  if (!doc) notFound();

  return (
    <article className="mx-auto w-full max-w-2xl px-6 py-20 sm:py-24">
      <p className="font-mono text-[11px] tracking-[0.14em] text-subtle uppercase">
        Legal · beta
      </p>
      <h1 className="display mt-4 text-[clamp(2.25rem,5vw,3.25rem)] text-foreground">
        {doc.title}
      </h1>
      <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
        {doc.intro}
      </p>

      <div className="mt-10 space-y-8">
        {doc.sections.map((section) => (
          <section key={section.h}>
            <h2 className="text-[16px] font-medium text-foreground">
              {section.h}
            </h2>
            <p className="mt-2 text-[14.5px] leading-relaxed text-muted-foreground">
              {section.p}
            </p>
          </section>
        ))}
      </div>

      <p className="mt-12 rounded-[12px] border border-white/[0.08] bg-white/[0.02] p-4 text-[12.5px] leading-relaxed text-subtle">
        Placeholder pending review by an Indian-qualified lawyer before public
        launch. Do not rely on this text as legal advice.
      </p>
    </article>
  );
}
