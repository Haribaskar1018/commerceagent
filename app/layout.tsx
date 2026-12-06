import { ClerkProvider } from "@clerk/nextjs";
import { shadcn } from "@clerk/ui/themes";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

/**
 * The Clerk application is still named "shopo" in the dashboard. Localizing
 * the two start screens keeps the product name consistent without mutating
 * shared Clerk configuration.
 */
const clerkLocalization = {
  signIn: {
    start: {
      title: "Sign in to ShopAgent",
      subtitle: "Pick up where your agent left off.",
    },
  },
  signUp: {
    start: {
      title: "Create your ShopAgent account",
      subtitle: "Unmetered during the private beta. No card required.",
    },
  },
};

export const metadata: Metadata = {
  metadataBase: new URL("https://shopagent.in"),
  title: {
    default: "ShopAgent â€” an AI that shops Flipkart for you",
    template: "%s Â· ShopAgent",
  },
  description:
    "Tell ShopAgent what you need. It searches Flipkart, compares real listings, and explains the trade-offs â€” while you watch and take over whenever you want.",
  openGraph: {
    title: "ShopAgent â€” an AI that shops Flipkart for you",
    description:
      "Searches Flipkart, compares real listings, and explains the trade-offs â€” with a live view you can take over.",
    type: "website",
    locale: "en_IN",
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en-IN"
      className={`dark ${geistSans.variable} ${geistMono.variable} h-full`}
    >
      <body className="min-h-full bg-background text-foreground">
        <ClerkProvider
          appearance={{ theme: shadcn }}
          localization={clerkLocalization}
        >
          {children}
        </ClerkProvider>
      </body>
    </html>
  );
}
