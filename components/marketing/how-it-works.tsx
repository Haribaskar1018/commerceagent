const steps = [
  {
    n: "01",
    title: "Describe the job",
    body: "“Wireless headphones under ₹2,000 with good battery.” Constraints are respected literally — budget is a wall, not a hint.",
  },
  {
    n: "02",
    title: "Watch it search",
    body: "A real browser opens Flipkart in a split view. It searches, reads listings, filters, and ranks. You see each step as it happens.",
  },
  {
    n: "03",
    title: "Take over or take the picks",
    body: "Hit a login wall and the agent asks for you. Otherwise you get four researched options, two explained picks, a shareable comparison and a cart you can review before paying.",
  },
];

export function HowItWorks() {
  return (
    <section id="how" className="scroll-mt-20 mx-auto w-full max-w-6xl px-6 py-20 sm:py-28">
      <div className="grid gap-12 md:grid-cols-[0.9fr_1.1fr] md:gap-16">
        <div>
          <p className="text-[12px] tracking-[0.14em] text-subtle uppercase">
            How it works
          </p>
          <h2 className="display mt-4 text-[clamp(2rem,4.2vw,3rem)] text-foreground">
            Three steps.
            <br />
            <span className="text-muted-foreground">Nothing to learn.</span>
          </h2>
          <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-muted-foreground">
            The agent is deliberately slow and visible. Speed you can&apos;t
            inspect is just a spinner with better branding.
          </p>
        </div>

        <ol className="relative border-l border-white/[0.08] pl-8">
          {steps.map((step) => (
            <li key={step.n} className="relative pb-10 last:pb-0">
              <span
                aria-hidden
                className="absolute top-1 -left-[38px] grid size-5 place-items-center rounded-full border border-white/10 bg-background font-mono text-[9px] text-subtle"
              >
                {step.n}
              </span>
              <h3 className="text-[17px] font-medium text-foreground">
                {step.title}
              </h3>
              <p className="mt-2 max-w-md text-[14px] leading-relaxed text-muted-foreground">
                {step.body}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
