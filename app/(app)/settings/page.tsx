"use client";

import Link from "next/link";
import { useClerk } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { ArrowUpRight, ShieldCheck, UserRound } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";

export default function SettingsPage() {
  const { openUserProfile } = useClerk();
  const me = useQuery(api.users.me);

  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-10">
      <p className="text-[11.5px] tracking-[0.14em] text-subtle uppercase">
        Account
      </p>
      <h1 className="display mt-2 text-[2rem] text-foreground">Settings</h1>
      <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">
        Profile, plan and usage. Clerk owns your sign-in; Convex owns your
        conversations and runs.
      </p>

      <section className="mt-8 overflow-hidden rounded-[14px] border border-white/[0.07] bg-white/[0.015]">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.06] p-5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-full border border-white/10 bg-white/[0.04]">
              <UserRound className="size-4 text-muted-foreground" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13.5px] font-medium text-foreground">
                {me?.name ?? "Your account"}
              </p>
              <p className="mt-0.5 truncate text-[12px] text-subtle">
                {me?.email ?? "Loading…"}
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            className="rounded-full border-white/12 bg-transparent text-[12.5px] hover:bg-white/[0.05]"
            onClick={() => openUserProfile()}
          >
            Manage account
          </Button>
        </div>

        <div className="grid gap-px bg-white/[0.06] sm:grid-cols-2">
          <div className="bg-[#0b0b0e] p-5">
            <p className="text-[11px] tracking-[0.12em] text-subtle uppercase">
              Plan
            </p>
            <p className="mt-2 text-[14px] font-medium text-foreground">
              Free beta
            </p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">
              Five runs included. No card, no renewal.
            </p>
          </div>
          <div className="bg-[#0b0b0e] p-5">
            <p className="text-[11px] tracking-[0.12em] text-subtle uppercase">
              Runs left
            </p>
            <p className="mt-2 text-[14px] font-medium text-foreground">
              {me ? `${me.runsRemaining} runs` : "—"}
            </p>
            <Link
              href="/billing"
              className="mt-1 inline-flex items-center gap-1 text-[12.5px] text-muted-foreground transition-colors hover:text-foreground"
            >
              Buy more runs
              <ArrowUpRight className="size-3" aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      <section className="mt-4 rounded-[14px] border border-white/[0.07] bg-white/[0.015] p-5">
        <div className="flex items-start gap-3">
          <ShieldCheck
            className="mt-0.5 size-4 shrink-0 text-signal"
            aria-hidden
          />
          <div>
            <p className="text-[13px] font-medium text-foreground">
              Your logins stay yours
            </p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">
              ShopAgent never stores retailer passwords. A takeover session lives
              in the browser provider and is released after the run. Deleting
              your account removes your conversations and run records.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
