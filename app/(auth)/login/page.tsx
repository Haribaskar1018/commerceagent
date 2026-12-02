import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return (
    <>
      <h1 className="text-[26px] font-normal tracking-tight text-foreground">
        Welcome back
      </h1>
      <p className="mt-2 mb-8 text-[14px] text-muted-foreground">
        Sign in to pick up where your agent left off.
      </p>
      <AuthForm mode="signIn" />
    </>
  );
}
