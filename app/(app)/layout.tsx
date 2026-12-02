import { redirect } from "next/navigation";
import {
  ConvexAuthNextjsServerProvider,
  isAuthenticatedNextjs,
} from "@convex-dev/auth/nextjs/server";
import { ConvexClientProvider } from "@/components/providers";
import { AppShell } from "@/components/app/app-shell";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  // Server-side check in addition to the proxy redirect: never rely on the
  // edge/proxy layer alone for authorization.
  if (!(await isAuthenticatedNextjs())) {
    redirect("/login");
  }

  return (
    <ConvexAuthNextjsServerProvider>
      <ConvexClientProvider>
        <AppShell>{children}</AppShell>
      </ConvexClientProvider>
    </ConvexAuthNextjsServerProvider>
  );
}
