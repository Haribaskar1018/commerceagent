import Link from "next/link";
import { Logo } from "@/components/site-logo";
import { ConvexClientProvider } from "@/components/providers";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <ConvexClientProvider>
      <div className="grid min-h-dvh grid-cols-1 lg:grid-cols-[1.1fr_1fr]">
        {/* Brand panel — hidden on small screens so the form gets the room. */}
        <aside className="relative hidden overflow-hidden border-r border-white/[0.06] lg:flex lg:flex-col lg:justify-between lg:p-10">
          <div aria-hidden className="dot-grid absolute inset-0 -z-20 opacity-25" />
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-[radial-gradient(70%_60%_at_20%_10%,rgba(200,255,77,0.08),transparent_70%)]"
          />

          <Logo />

          <div className="max-w-md">
            <p className="display text-[clamp(2rem,3.4vw,2.75rem)] text-foreground">
              Shopping is money.
              <br />
              <span className="text-muted-foreground">Money deserves witnesses.</span>
            </p>
            <p className="mt-5 text-[14px] leading-relaxed text-muted-foreground">
              You get five runs free. The agent searches Flipkart in a browser you
              can watch, and stops the moment it needs you.
            </p>
          </div>

          <p className="text-[12px] text-subtle">
            No autonomous checkout · Runs never expire · Failed runs refunded
          </p>
        </aside>

        <main className="flex flex-col">
          <div className="flex h-16 items-center px-6 lg:hidden">
            <Logo />
          </div>
          <div className="flex flex-1 items-center justify-center px-6 py-12">
            <div className="w-full max-w-sm">{children}</div>
          </div>
          <div className="px-6 pb-8 text-center text-[12px] text-subtle lg:text-right">
            <Link href="/legal/terms" className="hover:text-muted-foreground">
              Terms
            </Link>
            <span aria-hidden className="mx-2">
              ·
            </span>
            <Link href="/legal/privacy" className="hover:text-muted-foreground">
              Privacy
            </Link>
          </div>
        </main>
      </div>
    </ConvexClientProvider>
  );
}
