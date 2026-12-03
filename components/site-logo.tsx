import Link from "next/link";
import { cn } from "cn";

/** Wordmark. A single signal dot keeps the mark monochrome otherwise. */
export function Logo({
  className,
  href = "/",
}: {
  className?: string;
  href?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group inline-flex items-center gap-2.5 text-[15px] font-medium tracking-tight text-foreground",
        className
      )}
    >
      <span
        aria-hidden
        className="relative grid size-6 place-items-center rounded-[7px] border border-white/12 bg-white/[0.04]"
      >
        <span className="size-1.5 rounded-full bg-signal shadow-[0_0_10px_var(--signal)]" />
      </span>
      ShopAgent
    </Link>
  );
}
