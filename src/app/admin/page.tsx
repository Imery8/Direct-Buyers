import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { getPhotoUrls, listSubmissions } from "@/lib/store";
import { STATUSES, STATUS_LABELS, type Status } from "@/lib/types";
import { logout } from "./actions";
import { StatusBadge, formatWhen, money } from "./ui";

export const metadata: Metadata = { title: "Offers inbox — Direct Auto Buyers", robots: { index: false } };

async function Inbox({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  await requireAdmin("/admin");

  const raw = (await searchParams).status;
  const filter = STATUSES.includes(raw as Status) ? (raw as Status) : undefined;

  const all = await listSubmissions();
  const subs = filter ? all.filter((s) => s.status === filter) : all;
  const covers = await getPhotoUrls(subs.map((s) => s.photos[0]).filter(Boolean));

  const counts = Object.fromEntries(STATUSES.map((st) => [st, all.filter((s) => s.status === st).length]));

  const tab = (label: string, href: string, active: boolean, count: number) => (
    <Link
      key={href}
      href={href}
      className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
        active ? "bg-navy text-white" : "bg-paper text-ink ring-1 ring-line hover:ring-navy/40"
      }`}
    >
      {label} <span className={active ? "text-white/70" : "text-muted"}>{count}</span>
    </Link>
  );

  return (
    <>
      <nav className="mb-6 flex gap-2 overflow-x-auto pb-1">
        {tab("All", "/admin", !filter, all.length)}
        {STATUSES.map((st) => tab(STATUS_LABELS[st], `/admin?status=${st}`, filter === st, counts[st]))}
      </nav>

      {subs.length === 0 ? (
        <div className="rounded-2xl bg-paper p-12 text-center text-muted ring-1 ring-line">
          {filter ? `No offers marked “${STATUS_LABELS[filter]}”.` : "No offers yet. They’ll show up here as soon as someone submits."}
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {subs.map((s, i) => (
            <li key={s.id}>
              <Link
                href={`/admin/${s.id}`}
                className="flex items-center gap-4 rounded-2xl bg-paper p-3 ring-1 ring-line transition hover:ring-navy/40"
              >
                <div className="h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-cream">
                  {covers[i] && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={covers[i]} alt="" className="h-full w-full object-cover" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate font-semibold">
                      {s.year} {s.make} {s.model}
                    </h2>
                    <StatusBadge status={s.status} />
                  </div>
                  <p className="mt-0.5 text-sm text-muted">
                    {s.mileage.toLocaleString("en-US")} mi · {s.name} · {s.zip}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">{formatWhen(s.createdAt)}</p>
                </div>
                <div className="text-right">
                  <div className="text-lg font-bold text-navy">{money(s.askingPrice)}</div>
                  <div className="text-xs text-muted">asking</div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default function AdminPage(props: PageProps<"/admin">) {
  return (
    <div className="mx-auto max-w-4xl px-5 py-10">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="font-display text-3xl font-semibold">Offers inbox</h1>
        <form action={logout}>
          <button className="text-sm text-muted hover:text-ink">Sign out</button>
        </form>
      </div>
      <Suspense fallback={<p className="text-muted">Loading offers…</p>}>
        <Inbox searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}
