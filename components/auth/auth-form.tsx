"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuthActions } from "@convex-dev/auth/react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function AuthForm({ mode }: { mode: "signIn" | "signUp" }) {
  const router = useRouter();
  const { signIn } = useAuthActions();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const isSignUp = mode === "signUp";

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);

    const form = new FormData(event.currentTarget);
    try {
      const result = await signIn("password", {
        email: String(form.get("email") ?? "").trim(),
        password: String(form.get("password") ?? ""),
        ...(isSignUp ? { name: String(form.get("name") ?? "").trim() } : {}),
        flow: mode,
      });

      if (!result?.signingIn) {
        setError("That did not work. Check your details and try again.");
        setPending(false);
        return;
      }

      router.push("/dashboard");
    } catch (caught) {
      // Convex surfaces provider errors as thrown strings; keep the raw text
      // short and actionable rather than a stack trace.
      const message = caught instanceof Error ? caught.message : String(caught);
      setError(cleanAuthError(message));
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      {isSignUp && (
        <div className="flex flex-col gap-2">
          <Label htmlFor="name" className="text-[13px] text-muted-foreground">
            Name
          </Label>
          <Input
            id="name"
            name="name"
            autoComplete="name"
            required
            placeholder="Your name"
            className="h-11 rounded-[10px] border-white/10 bg-white/[0.03] px-3.5 text-[14px]"
          />
        </div>
      )}

      <div className="flex flex-col gap-2">
        <Label htmlFor="email" className="text-[13px] text-muted-foreground">
          Email
        </Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="you@example.com"
          className="h-11 rounded-[10px] border-white/10 bg-white/[0.03] px-3.5 text-[14px]"
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="password" className="text-[13px] text-muted-foreground">
          Password
        </Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete={isSignUp ? "new-password" : "current-password"}
          required
          minLength={8}
          placeholder="At least 8 characters"
          className="h-11 rounded-[10px] border-white/10 bg-white/[0.03] px-3.5 text-[14px]"
        />
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-[10px] border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-[13px] text-destructive"
        >
          {error}
        </p>
      )}

      <Button
        type="submit"
        disabled={pending}
        size="lg"
        className="mt-1 h-11 w-full rounded-full text-[14px] font-medium"
      >
        {pending && <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />}
        {isSignUp ? "Create account" : "Sign in"}
      </Button>

      <p className="text-center text-[13px] text-muted-foreground">
        {isSignUp ? "Already have an account? " : "New to ShopAgent? "}
        <Link
          href={isSignUp ? "/login" : "/signup"}
          className="text-foreground underline underline-offset-4 hover:text-signal"
        >
          {isSignUp ? "Sign in" : "Create one"}
        </Link>
      </p>
    </form>
  );
}

function cleanAuthError(message: string) {
  if (/invalid.*(credentials|secret|password)/i.test(message)) {
    return "Email or password is incorrect.";
  }
  if (/already exists|duplicate/i.test(message)) {
    return "An account with that email already exists.";
  }
  if (/password.*short|minimum/i.test(message)) {
    return "Password must be at least 8 characters.";
  }
  return message.length > 200 ? "Something went wrong. Try again." : message;
}
