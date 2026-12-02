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

export const metadata: Metadata = {
  metadataBase: new URL("https://shopagent.in"),
  title: {
    default: "ShopAgent — an AI that shops Flipkart for you",
    template: "%s · ShopAgent",
  },
  description:
    "Tell ShopAgent what you need. It searches Flipkart, compares real listings, and explains the trade-offs — while you watch and take over whenever you want.",
  openGraph: {
    title: "ShopAgent — an AI that shops Flipkart for you",
    description:
      "Searches Flipkart, compares real listings, and explains the trade-offs — with a live view you can take over.",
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
      <body className="min-h-full bg-background text-foreground">{children}</body>
    </html>
  );
}
