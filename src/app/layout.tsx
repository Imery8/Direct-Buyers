import type { Metadata } from "next";
import Link from "next/link";
import { Fraunces, Geist } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Direct Auto Buyers — Sell your car, fast and simple",
  description:
    "Tell us about your car, add a few photos, and name your price. Direct Auto Buyers buys cars from everyday people — any make, any condition.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <header className="bg-navy text-white">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
            <Link href="/" className="flex items-center gap-2.5">
              <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden>
                <rect width="32" height="32" rx="8" fill="#e3b341" />
                <path
                  d="M7 19.5v-3.2l2.2-4.6A2 2 0 0 1 11 10.5h10a2 2 0 0 1 1.8 1.2l2.2 4.6v3.2a1 1 0 0 1-1 1h-1M9 20.5H8a1 1 0 0 1-1-1M13 20.5h6M7.5 16.3h17"
                  stroke="#13294b"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
                <circle cx="11" cy="20.5" r="2" stroke="#13294b" strokeWidth="1.8" fill="none" />
                <circle cx="21" cy="20.5" r="2" stroke="#13294b" strokeWidth="1.8" fill="none" />
              </svg>
              <span className="font-display text-xl font-semibold tracking-tight">Direct Auto Buyers</span>
            </Link>
            <Link href="/#sell" className="rounded-lg bg-gold px-3.5 py-2 text-sm font-bold text-navy hover:brightness-105">
              Sell your car
            </Link>
          </div>
        </header>

        <main className="flex-1">{children}</main>

        <footer className="border-t border-line bg-paper">
          <div className="mx-auto flex max-w-5xl flex-col gap-2 px-5 py-6 text-sm text-muted sm:flex-row sm:justify-between">
            <span>© Direct Auto Buyers. We buy cars.</span>
            <Link href="/privacy" className="hover:text-ink">
              Privacy policy
            </Link>
          </div>
        </footer>
      </body>
    </html>
  );
}
