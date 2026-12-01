import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { getPhotoUrls, getSubmission } from "@/lib/store";
import { STATUSES, STATUS_LABELS } from "@/lib/types";
import { digitsOnly } from "@/lib/validation";
import { setStatus } from "../actions";
import { StatusBadge, formatWhenFull, money } from "../ui";

export const metadata: Metadata = { title: "Offer — Direct Auto Buyers", robots: { index: false } };

async function Detail({ params }: { params: PageProps<"/admin/[id]">["params"] }) {
  const { id } = await params;
  await requireAdmin(`/admin/${id}`);

  const s = await getSubmission(id);
  if (!s) notFound();
  const photos = await getPhotoUrls(s.photos);
  const car = `${s.year} ${s.make} ${s.model}`;
  const tel = digitsOnly(s.phone);

  const facts: [string, string][] = [
    ["Mileage", `${s.mileage.toLocaleString("en-US")} mi`],
    ["Condition", s.condition ?? "Not given"],
    ["ZIP code", s.zip],
    ["Submitted", formatWhenFull(s.createdAt)],
  ];

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-display text-3xl font-semibold">{car}</h1>
            <StatusBadge status={s.status} />
          </div>
          <p className="mt-1 text-muted">from {s.name}</p>
        </div>
        <div className="text-right">
          <div className="text-3xl font-bold text-navy">{money(s.askingPrice)}</div>
          <div className="text-sm text-muted">asking price</div>
        </div>
      </div>

      {/* Photos */}
      {s.photosRemovedAt ? (
        <div className="mt-6 rounded-2xl bg-paper p-6 text-center text-sm text-muted ring-1 ring-line">
          Photos were removed on {formatWhenFull(s.photosRemovedAt)}, 30 days after this offer was marked Passed.
          The details below are kept.
        </div>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {photos.map((url, i) => (
              <a
                key={i}
                href={url}
                target="_blank"
                rel="noreferrer"
                className={`block overflow-hidden rounded-xl bg-cream ${i === 0 ? "col-span-2 row-span-2 aspect-[4/3]" : "aspect-[4/3]"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt={`${car} photo ${i + 1}`} className="h-full w-full object-cover transition hover:scale-[1.02]" />
              </a>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted">
            Click a photo to open it full size.
            {s.status === "passed" && " Photos of passed offers are deleted automatically after 30 days."}
          </p>
        </>
      )}

      <div className="mt-8 grid gap-6 md:grid-cols-[1fr_280px]">
        <div className="flex flex-col gap-6">
          <section className="rounded-2xl bg-paper p-5 ring-1 ring-line">
            <h2 className="font-semibold">Details</h2>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              {facts.map(([k, v]) => (
                <div key={k}>
                  <dt className="text-muted">{k}</dt>
                  <dd className="font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="rounded-2xl bg-paper p-5 ring-1 ring-line">
            <h2 className="font-semibold">Seller&rsquo;s comments</h2>
            <p className="mt-2 whitespace-pre-wrap text-sm">{s.comments || <span className="text-muted">None</span>}</p>
          </section>
        </div>

        <aside className="flex flex-col gap-6">
          <section className="rounded-2xl bg-paper p-5 ring-1 ring-line">
            <h2 className="font-semibold">Contact {s.name.split(" ")[0]}</h2>
            <div className="mt-3 flex flex-col gap-2">
              {tel && (
                <>
                  <a href={`tel:${tel}`} className="rounded-xl bg-navy px-4 py-2.5 text-center font-semibold text-white hover:bg-navy-dark">
                    Call {s.phone}
                  </a>
                  <a href={`sms:${tel}`} className="rounded-xl px-4 py-2.5 text-center font-semibold text-navy ring-1 ring-line hover:ring-navy/40">
                    Text
                  </a>
                </>
              )}
              {s.email && (
                <a
                  href={`mailto:${s.email}?subject=${encodeURIComponent(`Your ${car}`)}`}
                  className="break-all rounded-xl px-4 py-2.5 text-center font-semibold text-navy ring-1 ring-line hover:ring-navy/40"
                >
                  {s.email}
                </a>
              )}
            </div>
          </section>

          <section className="rounded-2xl bg-paper p-5 ring-1 ring-line">
            <h2 className="font-semibold">Status</h2>
            <form action={setStatus} className="mt-3 grid grid-cols-2 gap-2">
              <input type="hidden" name="id" value={s.id} />
              {STATUSES.map((st) => (
                <button
                  key={st}
                  name="status"
                  value={st}
                  className={`rounded-xl px-3 py-2 text-sm font-semibold transition ${
                    s.status === st ? "bg-navy text-white" : "ring-1 ring-line hover:ring-navy/40"
                  }`}
                >
                  {STATUS_LABELS[st]}
                </button>
              ))}
            </form>
          </section>
        </aside>
      </div>
    </>
  );
}

export default function OfferPage(props: PageProps<"/admin/[id]">) {
  return (
    <div className="mx-auto max-w-4xl px-5 py-10">
      <Link href="/admin" className="text-sm text-muted hover:text-ink">
        ← All offers
      </Link>
      <div className="mt-4">
        <Suspense fallback={<p className="text-muted">Loading…</p>}>
          <Detail params={props.params} />
        </Suspense>
      </div>
    </div>
  );
}
