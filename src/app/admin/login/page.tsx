import type { Metadata } from "next";
import { Suspense } from "react";
import LoginForm from "./LoginForm";

export const metadata: Metadata = { title: "Sign in — Direct Auto Buyers", robots: { index: false } };

async function Form({ searchParams }: { searchParams: PageProps<"/admin/login">["searchParams"] }) {
  const next = (await searchParams).next;
  return <LoginForm next={typeof next === "string" ? next : undefined} />;
}

export default function LoginPage(props: PageProps<"/admin/login">) {
  return (
    <div className="mx-auto max-w-sm px-5 py-20">
      <div className="rounded-3xl bg-paper p-8 shadow-xl shadow-navy/10 ring-1 ring-line">
        <h1 className="font-display text-2xl font-semibold">Offers inbox</h1>
        <p className="mb-6 mt-1 text-sm text-muted">Direct Auto Buyers staff only.</p>
        <Suspense>
          <Form searchParams={props.searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
