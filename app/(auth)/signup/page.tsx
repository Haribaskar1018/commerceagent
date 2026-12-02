import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = {
  title: "Create account",
  robots: { index: false, follow: false },
};

export default function SignupPage() {
  return (
    <>
      <h1 className="text-[26px] font-normal tracking-tight text-foreground">
        Create your account
      </h1>
      <p className="mt-2 mb-8 text-[14px] text-muted-foreground">
        Five runs free, no card. Nothing renews on its own.
      </p>
      <AuthForm mode="signUp" />
    </>
  );
}
