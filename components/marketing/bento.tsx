import {
  Eye,
  Hand,
  Scale,
  ShieldCheck,
  ReceiptText,
  UserRoundCheck,
} from "lucide-react";

const features = [
  {
    icon: Eye,
    title: "Live view, not a spinner",
    body: "Watch the browser as it works. Every scroll, filter, and click is visible in real time — no black box, no “trust me”.",
    span: "md:col-span-2",
  },
  {
    icon: Hand,
    title: "Takeover in one click",
    body: "Login wall, OTP, or captcha? The agent pauses and hands you the browser. Resume when you're done.",
    span: "",
  },
  {
    icon: Scale,
    title: "Comparison that explains itself",
    body: "Four real listings researched page by page, compared side by side on specs, price and reviews — with two explained picks you can share as a read-only link.",
    span: "",
  },
  {
    icon: UserRoundCheck,
    title: "Your session, not ours",
    body: "Logins are saved as encrypted IDs and never exposed. Forget a login at any time from settings.",
    span: "",
  },
  {
    icon: ShieldCheck,
    title: "Guardrails by default",
    body: "Fixed budgets, step limits, and a hard stop before checkout. It can add to cart; it cannot buy.",
    span: "",
  },
  {
    icon: ReceiptText,
    title: "Runs, not credits",
    body: "One run is one job. Runs are unmetered during the private beta. No maths, no expiring coin packs.",
    span: "md:col-span-3",
  },
];

export function Bento() {
  return (
    <section id="product" className="scroll-mt-20 mx-auto w-full max-w-6xl px-6 py-20 sm:py-28">
      <div className="max-w-2xl">
        <p className="text-[12px] tracking-[0.14em] text-subtle uppercase">
          What you get
        </p>
        <h2 className="display mt-4 text-[clamp(2rem,4.2vw,3rem)] text-foreground">
          Built to be watched.
        </h2>
        <p className="mt-4 text-[16px] leading-relaxed text-muted-foreground">
          Most agents ask for blind trust. This one shows its work — because
          shopping is money, and money deserves witnesses.
        </p>
      </div>

      <div className="mt-12 grid grid-cols-1 gap-3 md:grid-cols-3">
        {features.map(({ icon: Icon, title, body, span }) => (
          <article
            key={title}
            className={
              "group glass relative overflow-hidden rounded-[14px] p-6 transition-colors hover:border-white/14 " +
              span
            }
          >
            <div className="flex size-9 items-center justify-center rounded-[10px] border border-white/[0.08] bg-white/[0.03]">
              <Icon className="size-4 text-foreground" aria-hidden />
            </div>
            <h3 className="mt-5 text-[15px] font-medium text-foreground">
              {title}
            </h3>
            <p className="mt-2 max-w-md text-[13.5px] leading-relaxed text-muted-foreground">
              {body}
            </p>
            <div
              aria-hidden
              className="pointer-events-none absolute -right-16 -bottom-16 size-40 rounded-full bg-white/[0.02] blur-2xl transition-opacity group-hover:bg-signal/[0.06]"
            />
          </article>
        ))}
      </div>
    </section>
  );
}
