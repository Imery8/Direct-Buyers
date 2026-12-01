import type { Metadata } from "next";
import Link from "next/link";
import { Fraunces, Geist } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Hidden Treasures — Sell your car, fast and simple",
  description:
    "Tell us about your car, add a few photos, and name your price. Hidden Treasures buys cars from everyday people — any make, any condition.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <header className="bg-navy text-white">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
            <Link href="/" className="flex items-center gap-2.5">
              <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden>
                <path d="M16 3 28 11 16 29 4 11Z" fill="#e3b341" />
                <path d="M4 11h24M11 11l5 18 5-18M10 3.8 11 11M22 3.8 21 11" stroke="#13294b" strokeWidth="1.4" fill="none" />
              </svg>
              <span className="font-display text-xl font-semibold tracking-tight">Hidden Treasures</span>
            </Link>
            <Link href="/#sell" className="rounded-lg bg-gold px-3.5 py-2 text-sm font-bold text-navy hover:brightness-105">
              Sell your car
            </Link>
          </div>
        </header>

        <main className="flex-1">{children}</main>

        <footer className="border-t border-line bg-paper">
          <div className="mx-auto flex max-w-5xl flex-col gap-2 px-5 py-6 text-sm text-muted sm:flex-row sm:justify-between">
            <span>© Hidden Treasures. We buy cars.</span>
            <Link href="/privacy" className="hover:text-ink">
              Privacy policy
            </Link>
          </div>
        </footer>
      </body>
    </html>
  );
}
