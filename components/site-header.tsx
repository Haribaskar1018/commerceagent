import Link from "next/link";
import { Suspense } from "react";
import { Show, UserButton } from "@clerk/nextjs";
import { Logo } from "@/components/site-logo";
import { Button } from "@/components/ui/button";

const links = [
  { href: "/", label: "Home" },
  { href: "/#product", label: "Product" },
  { href: "/#how", label: "How it works" },
  { href: "/pricing", label: "Pricing" },
  { href: "/#faq", label: "FAQ" },
];

function SignedOutActions() {
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="hidden h-9 rounded-full px-4 text-[13.5px] text-muted-foreground hover:text-foreground sm:inline-flex"
        render={<Link href="/sign-in" />}
      >
        Sign in
      </Button>
      <Button
        size="sm"
        className="h-9 rounded-full px-4 text-[13.5px] font-medium"
        render={<Link href="/sign-up" />}
      >
        Start free
      </Button>
    </>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-6">
        <Logo />

        <nav aria-label="Primary" className="hidden items-center gap-7 md:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-[13.5px] text-muted-foreground transition-colors hover:text-foreground"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Suspense fallback={<SignedOutActions />}>
            <Show when="signed-in" fallback={<SignedOutActions />}>
              <Button
                variant="ghost"
                size="sm"
                className="h-9 rounded-full px-4 text-[13.5px] text-muted-foreground hover:text-foreground"
                render={<Link href="/dashboard" />}
              >
                Open agent
              </Button>
              <UserButton />
            </Show>
          </Suspense>
        </div>
      </div>
    </header>
  );
}
