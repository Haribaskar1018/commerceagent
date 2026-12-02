const stats = [
  { value: "6s", label: "median search", note: "measured, not marketing" },
  { value: "40", label: "listings read", note: "per search, first page" },
  { value: "25", label: "step ceiling", note: "hard cap per run" },
  { value: "0", label: "auto checkouts", note: "you confirm every buy" },
];

export function Stats() {
  return (
    <section className="border-y border-white/[0.06] bg-white/[0.012]">
      <div className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-px px-6 py-10 sm:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="px-2 py-4 text-center sm:text-left">
            <p className="display text-[clamp(2rem,4vw,2.75rem)] text-foreground">
              {stat.value}
            </p>
            <p className="mt-1 text-[13px] text-foreground">{stat.label}</p>
            <p className="mt-0.5 text-[11.5px] text-subtle">{stat.note}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * "Built for Flipkart" is deliberately plain text, not a logo lockup:
 * we have no partnership, and implying one is a legal risk (plan §17).
 */
export function RetailerStrip() {
  return (
    <div className="border-b border-white/[0.06]">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-2 px-6 py-8 text-center sm:flex-row sm:justify-between sm:text-left">
        <p className="text-[12px] tracking-[0.14em] text-subtle uppercase">
          Working today on
        </p>
        <p className="text-[14px] text-muted-foreground">
          <span className="font-medium text-foreground">Flipkart</span> — search,
          compare, and add to cart. More retailers become adapters, not rewrites.
        </p>
      </div>
    </div>
  );
}
