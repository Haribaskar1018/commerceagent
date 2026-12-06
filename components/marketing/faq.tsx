"use client";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const faqs = [
  {
    q: "Does it buy things without asking?",
    a: "No. ShopAgent can add an item to your cart, but checkout is always yours. There is no autonomous purchase path in the product — not a setting, not a flag.",
  },
  {
    q: "Which sites does it work on?",
    a: "Flipkart today: search, compare, and add to cart. Other retailers become adapters rather than rewrites, so the list grows without the product changing underneath you.",
  },
  {
    q: "Why is it slower than a normal search?",
    a: "Because it is actually browsing. A real Chromium session loads pages, reads listings, and clicks through results. We show that work instead of hiding it behind a spinner.",
  },
  {
    q: "What happens when it hits a login or OTP?",
    a: "The run pauses in a “needs you” state and hands you the browser inside the app. Log in, then press Resume. The agent continues from where it stopped.",
  },
  {
    q: "Are my Flipkart credentials stored?",
    a: "No passwords, ever. Logins persist as an encrypted session-context ID that only the browser provider can resolve. You can forget a login from settings at any time.",
  },
  {
    q: "What if a run fails?",
    a: "During the private beta, runs are unmetered — a failed run costs nothing. After the beta, failed runs will be refunded automatically.",
  },
];

export function Faq() {
  return (
    <section id="faq" className="scroll-mt-20 mx-auto w-full max-w-3xl px-6 py-20 sm:py-28">
      <div className="text-center">
        <p className="text-[12px] tracking-[0.14em] text-subtle uppercase">FAQ</p>
        <h2 className="display mt-4 text-[clamp(2rem,4.2vw,3rem)] text-foreground">
          Reasonable questions.
        </h2>
      </div>

      <Accordion className="mt-10" multiple={false}>
        {faqs.map((faq, i) => (
          <AccordionItem key={faq.q} value={`faq-${i}`} className="py-1">
            <AccordionTrigger className="py-4 text-[15px] font-normal text-foreground hover:no-underline">
              {faq.q}
            </AccordionTrigger>
            <AccordionContent className="pb-5 text-[14px] leading-relaxed text-muted-foreground">
              {faq.a}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}
