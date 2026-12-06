import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Logo } from "@/components/site-logo";

/**
 * Shared frame for Clerk's prebuilt auth cards. The cards carry their own
 * surface, so this only supplies the page background, wordmark and legal line.
 */
export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden">
      <div
        aria-hidden
        className="dot-grid pointer-events-none absolute inset-0 opacity-30"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-48 left-1/2 h-96 w-[42rem] -translate-x-1/2 rounded-full bg-signal/[0.06] blur-3xl"
      />

      <header className="relative z-10 flex h-16 w-full max-w-6xl items-center justify-between self-center px-6">
        <Logo />
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[12.5px] text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          Back
        </Link>
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-6 py-10">
        <div className="w-full max-w-md">
          {children}
          <p className="mt-5 text-center text-[11.5px] leading-relaxed text-subtle">
            By continuing you agree to our{" "}
            <Link
              href="/legal/terms"
              className="text-muted-foreground underline decoration-white/20 underline-offset-2 transition-colors hover:text-foreground"
            >
              Terms
            </Link>{" "}
            and{" "}
            <Link
              href="/legal/privacy"
              className="text-muted-foreground underline decoration-white/20 underline-offset-2 transition-colors hover:text-foreground"
            >
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </main>

      <footer className="relative z-10 flex h-12 items-center justify-center gap-2 text-[11px] text-subtle">
        <span className="size-1.5 rounded-full bg-signal/70" aria-hidden />
        Unmetered during the private beta. No card required.
      </footer>
    </div>
  );
}
