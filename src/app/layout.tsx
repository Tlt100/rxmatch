import type { Metadata } from "next";
import { Public_Sans } from "next/font/google";
import { DemoBanner } from "@/components/DemoBanner";
import { SessionProvider } from "@/components/SessionProvider";
import { SiteHeader } from "@/components/SiteHeader";
import "./globals.css";

const publicSans = Public_Sans({ variable: "--font-public-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "RxMatch: compare health plans by your medications", template: "%s | RxMatch" },
  description:
    "See which health plans cover the treatments you need without prior authorization or step therapy, and what they cost.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${publicSans.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:bg-white focus:p-3">
          Skip to content
        </a>
        <DemoBanner />
        <SiteHeader />
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:py-12">
          <SessionProvider>{children}</SessionProvider>
        </main>
        <footer className="border-t border-line bg-mist">
          <div className="mx-auto max-w-6xl px-4 py-6 text-sm">
            <p className="font-semibold text-navy">Educational tool, not insurance, legal, or medical advice.</p>
            <p className="mt-1">No accounts. Your answers stay in this browser tab and clear when you refresh or close it.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
