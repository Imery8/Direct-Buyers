"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { MAKES } from "@/lib/car-data";
import CameraHelp from "./CameraHelp";
import { detectPlatform, probeCamera, useCameraPermission } from "./useCameraPermission";
import { CONDITIONS } from "@/lib/types";
import {
  MAX_PHOTOS,
  MAX_PHOTO_BYTES,
  MAX_YEAR,
  digitsOnly,
  validateSubmission,
  type FieldErrors,
} from "@/lib/validation";

type Photo = { id: string; file: File; preview: string };
type Errors = FieldErrors & { consent?: string; form?: string };

const YEARS = Array.from({ length: MAX_YEAR - 1950 + 1 }, (_, i) => MAX_YEAR - i);
/** True on phones/tablets (finger input), where a separate "Take photo" button makes sense. */
const subscribeTouch = (cb: () => void) => {
  const mq = window.matchMedia("(pointer: coarse)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const useIsTouch = () =>
  useSyncExternalStore(subscribeTouch, () => window.matchMedia("(pointer: coarse)").matches, () => false);

/** "help" = camera reported blocked; "help-manual" = seller asked for help after the camera didn't work. */
type CameraNotice = null | "help" | "help-manual" | "ready" | "maybe-blocked" | "nocamera";

const PLACEHOLDER_FOLDER = "submissions/00000000-0000-0000-0000-000000000000";

// ---------- helpers ----------

function formatPhone(v: string) {
  const d = digitsOnly(v).slice(0, 10);
  if (d.length < 4) return d;
  if (d.length < 7) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

function formatNumber(v: string) {
  const d = digitsOnly(v).slice(0, 9);
  return d ? Number(d).toLocaleString("en-US") : "";
}

function extOf(file: File) {
  const fromName = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (["jpg", "jpeg", "png", "webp", "heic", "heif"].includes(fromName)) return fromName;
  const fromType = file.type.split("/")[1];
  return fromType === "jpeg" ? "jpg" : fromType || "jpg";
}

/** Shrink big phone photos to ~1600px JPEGs so uploads are fast on mobile data. */
async function compress(file: File): Promise<{ blob: Blob; ext: string }> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.82));
    if (blob) return { blob, ext: "jpg" };
  } catch {
    // Browser can't decode this format (e.g. HEIC on desktop) — send the original.
  }
  return { blob: file, ext: extOf(file) };
}

// ---------- small UI pieces ----------

function Field({
  label,
  hint,
  error,
  optional,
  children,
  htmlFor,
}: {
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  htmlFor?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-semibold text-ink">
        {label}
        {optional && <span className="ml-1.5 font-normal text-muted">(optional)</span>}
      </label>
      {children}
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-sm text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

const inputCls = (err?: string) =>
  `w-full rounded-xl border bg-white px-3.5 py-3 text-base text-ink outline-none transition placeholder:text-muted/70 focus:border-navy focus:ring-4 focus:ring-navy/10 ${
    err ? "border-danger" : "border-line"
  }`;

function Section({ step, title, children }: { step: number; title: string; children: React.ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-5 border-t border-line pt-8 first:border-t-0 first:pt-0">
      <legend className="mb-5 flex items-center gap-3 font-display text-xl font-semibold text-ink">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-navy text-sm font-bold text-white">
          {step}
        </span>
        {title}
      </legend>
      {children}
    </fieldset>
  );
}

// ---------- the form ----------

export default function SellForm() {
  const router = useRouter();
  const ids = useId();
  const libraryInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const isTouch = useIsTouch();
  const cameraState = useCameraPermission();
  const [cameraNotice, setCameraNotice] = useState<CameraNotice>(null);
  // If the browser reports the camera allowed after the seller visits Settings, swap the help for a "ready" note.
  // (iPhone Safari keeps saying "prompt" even when blocked, so only a real "granted" counts; there the
  // seller uses "I turned it on, try again", which re-tests the camera.)
  const notice: CameraNotice = cameraNotice === "help" && cameraState === "granted" ? "ready" : cameraNotice;
  const cameraOpen = useRef(false);

  // Safety net: if the camera was opened but the seller backed out without a photo (e.g. a black
  // screen because the camera is blocked in a way the browser didn't report), offer the help.
  useEffect(() => {
    const input = cameraInput.current;
    if (!input) return;
    const onCancel = () => {
      if (cameraOpen.current) setCameraNotice("maybe-blocked");
      cameraOpen.current = false;
    };
    input.addEventListener("cancel", onCancel);
    return () => input.removeEventListener("cancel", onCancel);
  }, []);

  const [values, setValues] = useState({
    year: "",
    make: "",
    model: "",
    mileage: "",
    condition: "",
    askingPrice: "",
    comments: "",
    name: "",
    phone: "",
    email: "",
    zip: "",
    website: "", // honeypot
  });
  const [consent, setConsent] = useState(false);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [dragging, setDragging] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  // Free preview object URLs when photos are removed / on unmount.
  const photosRef = useRef(photos);
  photosRef.current = photos;
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.preview)), []);

  const set = (k: keyof typeof values) => (v: string) => setValues((s) => ({ ...s, [k]: v }));

  function payload() {
    return {
      ...values,
      photos: photos.map((_, i) => `${PLACEHOLDER_FOLDER}/${i}.jpg`),
    };
  }

  function check(): Errors {
    const r = validateSubmission(payload());
    const errs: Errors = r.ok ? {} : { ...r.errors };
    if (!consent) errs.consent = "Please agree so we can contact you";
    return errs;
  }

  // After the first submit attempt, re-check as the seller fixes things.
  useEffect(() => {
    if (submitted) setErrors(check());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values, photos, consent, submitted]);

  function addFiles(list: FileList | File[]) {
    const incoming = Array.from(list).filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name));
    const tooBig = incoming.filter((f) => f.size > MAX_PHOTO_BYTES);
    const ok = incoming.filter((f) => f.size <= MAX_PHOTO_BYTES);
    setPhotos((cur) => {
      const room = MAX_PHOTOS - cur.length;
      const added = ok.slice(0, room).map((file) => ({
        id: crypto.randomUUID(),
        file,
        preview: URL.createObjectURL(file),
      }));
      return [...cur, ...added];
    });
    if (tooBig.length) setErrors((e) => ({ ...e, photos: "Some photos were too large (15 MB max) and were skipped" }));
    else if (ok.length + photos.length > MAX_PHOTOS)
      setErrors((e) => ({ ...e, photos: `Only the first ${MAX_PHOTOS} photos were added` }));
  }

  function removePhoto(id: string) {
    setPhotos((cur) => {
      const p = cur.find((x) => x.id === id);
      if (p) URL.revokeObjectURL(p.preview);
      return cur.filter((x) => x.id !== id);
    });
  }

  function makeCover(id: string) {
    setPhotos((cur) => {
      const p = cur.find((x) => x.id === id)!;
      return [p, ...cur.filter((x) => x.id !== id)];
    });
  }

  function openCamera() {
    setCameraNotice(null);
    cameraOpen.current = true;
    cameraInput.current?.click();
  }

  /** If the camera test finishes this fast, no prompt was shown and the tap still counts, so we can open the camera. */
  const INSTANT_MS = 700;
  const [checkingCamera, setCheckingCamera] = useState(false);

  async function takePhoto() {
    if (checkingCamera) return;
    // Known to work this visit: straight into the camera.
    if (cameraState === "granted") return openCamera();
    if (cameraState === "denied") return setCameraNotice("help");

    // iPhone Safari says "prompt" even when the camera is set to Deny, so quickly try it first.
    setCheckingCamera(true);
    const { result, ms } = await probeCamera();
    setCheckingCamera(false);

    if (result === "denied") return setCameraNotice("help");
    if (result === "nocamera") return setCameraNotice("nocamera");
    if (result === "allowed" && ms > INSTANT_MS) {
      // The seller just answered the browser's prompt; browsers won't open the camera without a fresh tap.
      return setCameraNotice("ready");
    }
    // Allowed instantly, or the browser can't tell us: open the phone's camera.
    openCamera();
  }

  function choosePhotos() {
    setCameraNotice(null);
    libraryInput.current?.click();
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    const errs = check();
    setErrors(errs);
    if (Object.keys(errs).length) {
      const first = document.querySelector<HTMLElement>("[aria-invalid='true'], [data-error='true']");
      first?.scrollIntoView({ behavior: "smooth", block: "center" });
      first?.focus?.({ preventScroll: true });
      return;
    }

    try {
      setBusy("Preparing photos…");
      const prepared = await Promise.all(photos.map((p) => compress(p.file)));

      setBusy("Uploading photos…");
      const res = await fetch("/api/uploads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ exts: prepared.map((p) => p.ext) }),
      });
      const up = await res.json();
      if (!res.ok) throw new Error(up.error ?? "Upload failed");

      let done = 0;
      await Promise.all(
        prepared.map(async (p, i) => {
          const r = await fetch(up.targets[i].url, {
            method: "PUT",
            headers: { "Content-Type": p.blob.type || "application/octet-stream" },
            body: p.blob,
          });
          if (!r.ok) throw new Error("A photo failed to upload. Please try again.");
          done++;
          setBusy(`Uploading photos (${done}/${prepared.length})…`);
        }),
      );

      setBusy("Sending your offer…");
      const sres = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          consent,
          photos: up.targets.map((t: { path: string }) => t.path),
        }),
      });
      const out = await sres.json();
      if (!sres.ok) {
        if (out.errors) setErrors(out.errors);
        throw new Error(out.error ?? "Please check the highlighted fields.");
      }
      router.push("/thank-you");
    } catch (err) {
      setErrors((e) => ({ ...e, form: err instanceof Error ? err.message : "Something went wrong" }));
      setBusy(null);
    }
  }

  const id = (k: string) => `${ids}-${k}`;
  const invalid = (k: keyof Errors) => (errors[k] ? true : undefined);

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-8">
      {/* 1. Car */}
      <Section step={1} title="Your car">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <Field label="Year" htmlFor={id("year")} error={errors.year}>
            <select
              id={id("year")}
              value={values.year}
              onChange={(e) => set("year")(e.target.value)}
              aria-invalid={invalid("year")}
              className={inputCls(errors.year)}
            >
              <option value="">Select</option>
              {YEARS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Make" htmlFor={id("make")} error={errors.make}>
            <input
              id={id("make")}
              list={id("makes")}
              value={values.make}
              onChange={(e) => set("make")(e.target.value)}
              placeholder="Toyota"
              autoComplete="off"
              aria-invalid={invalid("make")}
              className={inputCls(errors.make)}
            />
            <datalist id={id("makes")}>
              {MAKES.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </Field>
          <Field label="Model" htmlFor={id("model")} error={errors.model}>
            <input
              id={id("model")}
              value={values.model}
              onChange={(e) => set("model")(e.target.value)}
              placeholder="Camry"
              autoComplete="off"
              aria-invalid={invalid("model")}
              className={inputCls(errors.model)}
            />
          </Field>
        </div>

        <Field label="Mileage" htmlFor={id("mileage")} error={errors.mileage}>
          <div className="relative">
            <input
              id={id("mileage")}
              inputMode="numeric"
              value={values.mileage}
              onChange={(e) => set("mileage")(formatNumber(e.target.value))}
              placeholder="85,000"
              aria-invalid={invalid("mileage")}
              className={`${inputCls(errors.mileage)} pr-14`}
            />
            <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-muted">miles</span>
          </div>
        </Field>

        <Field label="Condition" optional>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Condition">
            {CONDITIONS.map((c) => {
              const active = values.condition === c;
              return (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => set("condition")(active ? "" : c)}
                  className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                    active
                      ? "border-navy bg-navy text-white"
                      : "border-line bg-white text-ink hover:border-navy/40"
                  }`}
                >
                  {c}
                </button>
              );
            })}
          </div>
        </Field>
      </Section>

      {/* 2. Photos */}
      <Section step={2} title="Photos">
        <div data-error={errors.photos ? "true" : undefined} tabIndex={-1} className="outline-none">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              addFiles(e.dataTransfer.files);
            }}
            className={`rounded-2xl border-2 border-dashed p-4 transition ${
              dragging ? "border-gold bg-gold/10" : errors.photos ? "border-danger" : "border-line bg-white"
            }`}
          >
            {photos.length > 0 && (
              <ul className="mb-4 grid grid-cols-3 gap-3 sm:grid-cols-5">
                {photos.map((p, i) => (
                  <li key={p.id} className="group relative aspect-square overflow-hidden rounded-xl bg-cream">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.preview} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" />
                    {i === 0 ? (
                      <span className="absolute left-1.5 top-1.5 rounded-md bg-navy/90 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                        Cover
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => makeCover(p.id)}
                        className="absolute left-1.5 top-1.5 rounded-md bg-white/90 px-1.5 py-0.5 text-[11px] font-semibold text-ink opacity-0 transition group-hover:opacity-100 focus:opacity-100"
                      >
                        Make cover
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removePhoto(p.id)}
                      aria-label={`Remove photo ${i + 1}`}
                      className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {photos.length < MAX_PHOTOS && (
              <>
                <div className={`grid gap-3 ${isTouch ? "grid-cols-2" : "grid-cols-1"}`}>
                  {isTouch && (
                    <button
                      type="button"
                      onClick={() => void takePhoto()}
                      disabled={checkingCamera}
                      className="flex flex-col items-center gap-1 rounded-xl bg-navy px-3 py-5 text-center text-white"
                    >
                      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
                        <path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.6l1.2-1.8A1.5 1.5 0 0 1 9.55 3.5h4.9a1.5 1.5 0 0 1 1.25.7L16.9 6h1.6A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z" />
                        <circle cx="12" cy="12.5" r="3.5" />
                      </svg>
                      <span className="font-semibold">Take photo</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={choosePhotos}
                    className={`flex flex-col items-center gap-1 rounded-xl px-3 py-5 text-center ${
                      isTouch ? "text-ink ring-1 ring-line hover:bg-cream" : "hover:bg-cream"
                    }`}
                  >
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="text-navy" aria-hidden>
                      <rect x="3" y="4" width="18" height="16" rx="2.5" />
                      <circle cx="9" cy="10" r="1.8" />
                      <path d="m21 16-5-5-9 9" />
                    </svg>
                    <span className="font-semibold">
                      {isTouch ? "Choose photos" : photos.length ? "Add more photos" : "Choose photos"}
                    </span>
                    {!isTouch && <span className="text-sm text-muted">or drag them here</span>}
                  </button>
                </div>
                <p className="mt-3 text-center text-sm text-muted">
                  Up to {MAX_PHOTOS} photos. Outside, inside, odometer, and any damage help most.
                </p>

                {(notice === "help" || notice === "help-manual") && (
                  <CameraHelp
                    platform={detectPlatform()}
                    onChooseInstead={choosePhotos}
                    onTryAgain={() => void takePhoto()}
                    onClose={() => setCameraNotice(null)}
                  />
                )}
                {notice === "ready" && (
                  <p role="status" className="mt-3 rounded-xl bg-success/10 px-4 py-3 text-sm font-medium text-success">
                    Camera is on. Tap <strong>Take photo</strong> to open it.
                  </p>
                )}
                {notice === "nocamera" && (
                  <p role="status" className="mt-3 rounded-xl bg-cream px-4 py-3 text-sm text-ink">
                    We couldn&rsquo;t find a camera on this device. Use <strong>Choose photos</strong> instead.
                  </p>
                )}
                {notice === "maybe-blocked" && (
                  <p role="status" className="mt-3 rounded-xl bg-cream px-4 py-3 text-sm text-ink">
                    Camera didn&rsquo;t open, or just showed a black screen?{" "}
                    <button
                      type="button"
                      onClick={() => setCameraNotice("help-manual")}
                      className="font-semibold text-navy underline"
                    >
                      See how to turn it on
                    </button>
                  </p>
                )}
              </>
            )}
            <input
              ref={libraryInput}
              type="file"
              accept="image/*,.heic,.heif"
              multiple
              hidden
              onChange={(e) => {
                if (e.target.files) addFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <input
              ref={cameraInput}
              type="file"
              accept="image/*"
              capture="environment"
              hidden
              onChange={(e) => {
                cameraOpen.current = false;
                if (e.target.files) addFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </div>
          {errors.photos && (
            <p className="mt-1.5 text-sm text-danger" role="alert">
              {errors.photos}
            </p>
          )}
        </div>
      </Section>

      {/* 3. Price & notes */}
      <Section step={3} title="Your price">
        <Field label="How much do you want for it?" htmlFor={id("price")} error={errors.askingPrice}>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-lg font-semibold text-muted">$</span>
            <input
              id={id("price")}
              inputMode="numeric"
              value={values.askingPrice}
              onChange={(e) => set("askingPrice")(formatNumber(e.target.value))}
              placeholder="12,500"
              aria-invalid={invalid("askingPrice")}
              className={`${inputCls(errors.askingPrice)} pl-8 text-lg font-semibold`}
            />
          </div>
        </Field>
        <Field
          label="Anything we should know?"
          optional
          htmlFor={id("comments")}
          hint="Accidents, repairs, title status, recent work, how soon you want to sell…"
        >
          <textarea
            id={id("comments")}
            rows={4}
            maxLength={2000}
            value={values.comments}
            onChange={(e) => set("comments")(e.target.value)}
            className={inputCls()}
          />
        </Field>
      </Section>

      {/* 4. Contact */}
      <Section step={4} title="How do we reach you?">
        <Field label="Name" htmlFor={id("name")} error={errors.name}>
          <input
            id={id("name")}
            autoComplete="name"
            value={values.name}
            onChange={(e) => set("name")(e.target.value)}
            aria-invalid={invalid("name")}
            className={inputCls(errors.name)}
          />
        </Field>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Phone" htmlFor={id("phone")} error={errors.phone}>
            <input
              id={id("phone")}
              type="tel"
              autoComplete="tel"
              value={values.phone}
              onChange={(e) => set("phone")(formatPhone(e.target.value))}
              placeholder="(555) 555-5555"
              aria-invalid={invalid("phone")}
              className={inputCls(errors.phone)}
            />
          </Field>
          <Field label="Email" htmlFor={id("email")} error={errors.email}>
            <input
              id={id("email")}
              type="email"
              autoComplete="email"
              value={values.email}
              onChange={(e) => set("email")(e.target.value)}
              placeholder="you@example.com"
              aria-invalid={invalid("email")}
              className={inputCls(errors.email)}
            />
          </Field>
        </div>
        <p className="-mt-2 text-sm text-muted">Phone or email is fine — whichever you prefer.</p>
        <Field label="ZIP code" htmlFor={id("zip")} error={errors.zip}>
          <input
            id={id("zip")}
            inputMode="numeric"
            autoComplete="postal-code"
            value={values.zip}
            onChange={(e) => set("zip")(digitsOnly(e.target.value).slice(0, 5))}
            placeholder="90210"
            aria-invalid={invalid("zip")}
            className={`${inputCls(errors.zip)} sm:max-w-40`}
          />
        </Field>

        {/* Honeypot: hidden from people, bots fill it in. */}
        <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
          <label>
            Website
            <input tabIndex={-1} autoComplete="off" value={values.website} onChange={(e) => set("website")(e.target.value)} />
          </label>
        </div>

        <label className="flex items-start gap-3 text-sm text-ink" data-error={errors.consent ? "true" : undefined}>
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 h-5 w-5 shrink-0 accent-navy"
          />
          <span>
            I agree that Direct Auto Buyers may contact me by phone, text, or email about my car. Submitting is not a
            commitment to sell. See our{" "}
            <a href="/privacy" target="_blank" className="font-medium text-navy underline">
              privacy policy
            </a>
            .
            {errors.consent && <span className="mt-1 block text-danger">{errors.consent}</span>}
          </span>
        </label>
      </Section>

      {errors.form && (
        <p className="rounded-xl bg-danger/10 px-4 py-3 text-sm font-medium text-danger" role="alert">
          {errors.form}
        </p>
      )}

      <button
        type="submit"
        disabled={!!busy}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-gold px-6 py-4 text-lg font-bold text-navy shadow-sm transition hover:brightness-105 disabled:cursor-wait disabled:opacity-80"
      >
        {busy ? (
          <>
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-navy/30 border-t-navy" />
            {busy}
          </>
        ) : (
          "Send my offer"
        )}
      </button>
    </form>
  );
}
