import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Thanks! — Direct Auto Buyers" };

export default function ThankYou() {
  return (
    <div className="mx-auto max-w-xl px-5 py-20 text-center">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-success/10">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-success" aria-hidden>
          <path d="m5 12.5 4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <h1 className="mt-6 font-display text-3xl font-semibold">We got your offer!</h1>
      <p className="mt-3 text-lg text-muted">
        Thanks for thinking of Direct Auto Buyers. We&rsquo;ll look over your car and photos and reach out to you
        directly, usually within one business day.
      </p>
      <Link
        href="/"
        className="mt-8 inline-block rounded-xl border border-line bg-paper px-5 py-3 font-semibold text-ink hover:border-navy/40"
      >
        Back to home
      </Link>
    </div>
  );
}
