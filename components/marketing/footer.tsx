import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/site-logo";

export function FinalCta() {
  return (
    <section className="mx-auto w-full max-w-6xl px-6 pb-20 sm:pb-28">
      <div className="relative overflow-hidden rounded-[14px] border border-white/[0.08] bg-[radial-gradient(120%_100%_at_50%_0%,rgba(200,255,77,0.10),transparent_60%)] px-6 py-16 text-center sm:py-20">
        <div aria-hidden className="dot-grid absolute inset-0 -z-10 opacity-25" />
        <h2 className="display mx-auto max-w-2xl text-[clamp(2rem,5vw,3.5rem)] text-foreground">
          Stop tab-hopping.
          <br />
          <span className="text-muted-foreground">Start delegating.</span>
        </h2>
        <p className="mx-auto mt-5 max-w-md text-[15px] leading-relaxed text-muted-foreground">
          Unmetered during the private beta. No card, no subscription, no
          auto-renewal to cancel later.
        </p>
        <div className="mt-8 flex justify-center">
          <Button
            size="lg"
            className="h-12 rounded-full px-6 text-[15px] font-medium"
            render={<Link href="/sign-up" />}
          >
            Create your account
            <ArrowRight className="ml-1.5 size-4" aria-hidden />
          </Button>
        </div>
      </div>
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-white/[0.06]">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-6 py-12 sm:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-[26ch] text-[13px] leading-relaxed text-subtle">
            An AI shopping agent you can watch, interrupt, and trust with a
            budget.
          </p>
        </div>

        <FooterCol
          title="Product"
          links={[
            { label: "How it works", href: "/#how" },
            { label: "Pricing", href: "/pricing" },
            { label: "FAQ", href: "/#faq" },
          ]}
        />
        <FooterCol
          title="Account"
          links={[
            { label: "Sign in", href: "/sign-in" },
            { label: "Create account", href: "/sign-up" },
            { label: "Billing", href: "/billing" },
          ]}
        />
        <FooterCol
          title="Legal"
          links={[
            { label: "Terms", href: "/legal/terms" },
            { label: "Privacy", href: "/legal/privacy" },
            { label: "Refunds", href: "/legal/terms#refunds" },
          ]}
        />
      </div>

      <div className="border-t border-white/[0.06]">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-2 px-6 py-6 text-[12px] text-subtle sm:flex-row">
          <p>
            © <CurrentYear /> ShopAgent. Made in India.
          </p>
          <p>
            Not affiliated with Flipkart. Product data belongs to its owners.
          </p>
        </div>
      </div>
    </footer>
  );
}

/** Cache Components forbids reading the clock during prerender unless cached. */
async function CurrentYear() {
  "use cache";
  return <>{new Date().getFullYear()}</>;
}

function FooterCol({
  title,
  links,
}: {
  title: string;
  links: { label: string; href: string }[];
}) {
  return (
    <div>
      <p className="text-[12px] tracking-[0.12em] text-subtle uppercase">
        {title}
      </p>
      <ul className="mt-3 space-y-2">
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="text-[13px] text-muted-foreground transition-colors hover:text-foreground"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
