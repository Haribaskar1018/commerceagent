import { Check, CircleAlert, ShoppingCart } from "lucide-react";
import { cn } from "cn";
import { CART_OUTCOME_LABEL, type CartOutcome } from "@/lib/shortlist";

const STYLES: Record<CartOutcome, string> = {
  added: "border-signal/30 bg-signal/10 text-foreground",
  "already-in-cart": "border-white/12 bg-white/[0.04] text-muted-foreground",
  "buy-now-only": "border-amber-300/25 bg-amber-300/[0.07] text-amber-100/85",
  failed: "border-red-400/20 bg-red-400/[0.06] text-red-200/80",
};

const ICONS = {
  added: ShoppingCart,
  "already-in-cart": Check,
  "buy-now-only": CircleAlert,
  failed: CircleAlert,
} as const;

export function CartOutcomeBadge({
  outcome,
  className,
}: {
  outcome?: CartOutcome | null;
  className?: string;
}) {
  if (!outcome) return null;
  const Icon = ICONS[outcome];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-1.5 py-px text-[10px] font-medium whitespace-nowrap",
        STYLES[outcome],
        className
      )}
    >
      <Icon className="size-2.5" aria-hidden />
      {CART_OUTCOME_LABEL[outcome]}
    </span>
  );
}
