import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { config, useLocalStorage } from "./config";
import type { Status, Submission, SubmissionInput, UploadTarget } from "./types";

/**
 * One storage API, two backends:
 *  - Supabase (production): Postgres table + private Storage bucket.
 *  - Local disk (./.data) when Supabase isn't configured, so the site runs with zero setup.
 */

export const ALLOWED_EXTS = ["jpg", "jpeg", "png", "webp", "heic", "heif"] as const;

// ---------- Supabase ----------

let _sb: SupabaseClient | null = null;
function sb() {
  _sb ??= createClient(config.supabaseUrl, config.supabaseServiceKey, {
    auth: { persistSession: false },
  });
  return _sb;
}

type Row = {
  id: string;
  created_at: string;
  status: Status;
  year: number;
  make: string;
  model: string;
  mileage: number;
  condition: Submission["condition"];
  asking_price: number;
  comments: string;
  name: string;
  phone: string;
  email: string;
  zip: string;
  photos: string[];
};

const fromRow = (r: Row): Submission => ({
  id: r.id,
  createdAt: r.created_at,
  status: r.status,
  year: r.year,
  make: r.make,
  model: r.model,
  mileage: r.mileage,
  condition: r.condition,
  askingPrice: r.asking_price,
  comments: r.comments,
  name: r.name,
  phone: r.phone,
  email: r.email,
  zip: r.zip,
  photos: r.photos,
});

// ---------- Local disk ----------

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "submissions.json");
export const LOCAL_UPLOAD_DIR = path.join(DATA_DIR, "uploads");

async function readLocal(): Promise<Submission[]> {
  try {
    return JSON.parse(await fs.readFile(DB_FILE, "utf8"));
  } catch {
    return [];
  }
}
async function writeLocal(rows: Submission[]) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DB_FILE, JSON.stringify(rows, null, 2));
}

// ---------- Public API ----------

/** Reserve storage paths for a new submission's photos and return where the browser should PUT each one. */
export async function createUploadTargets(exts: string[]): Promise<UploadTarget[]> {
  const folder = `submissions/${randomUUID()}`;
  const paths = exts.map((ext, i) => `${folder}/${i}.${ext}`);

  if (useLocalStorage) {
    return paths.map((p) => ({ path: p, url: `/api/local-upload?path=${encodeURIComponent(p)}` }));
  }

  return Promise.all(
    paths.map(async (p) => {
      const { data, error } = await sb().storage.from(config.photoBucket).createSignedUploadUrl(p);
      if (error || !data) throw new Error(`Could not create upload URL: ${error?.message}`);
      return { path: p, url: data.signedUrl };
    }),
  );
}

export async function createSubmission(input: SubmissionInput): Promise<Submission> {
  if (useLocalStorage) {
    const sub: Submission = { ...input, id: randomUUID(), createdAt: new Date().toISOString(), status: "new" };
    const rows = await readLocal();
    rows.unshift(sub);
    await writeLocal(rows);
    return sub;
  }

  const { data, error } = await sb()
    .from("submissions")
    .insert({
      year: input.year,
      make: input.make,
      model: input.model,
      mileage: input.mileage,
      condition: input.condition,
      asking_price: input.askingPrice,
      comments: input.comments,
      name: input.name,
      phone: input.phone,
      email: input.email,
      zip: input.zip,
      photos: input.photos,
    })
    .select()
    .single();
  if (error) throw new Error(`Could not save submission: ${error.message}`);
  return fromRow(data as Row);
}

export async function listSubmissions(status?: Status): Promise<Submission[]> {
  if (useLocalStorage) {
    const rows = await readLocal();
    return status ? rows.filter((r) => r.status === status) : rows;
  }
  let q = sb().from("submissions").select("*").order("created_at", { ascending: false }).limit(500);
  if (status) q = q.eq("status", status);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data as Row[]).map(fromRow);
}

export async function getSubmission(id: string): Promise<Submission | null> {
  if (useLocalStorage) return (await readLocal()).find((r) => r.id === id) ?? null;
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const { data, error } = await sb().from("submissions").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? fromRow(data as Row) : null;
}

export async function updateStatus(id: string, status: Status) {
  if (useLocalStorage) {
    const rows = await readLocal();
    const row = rows.find((r) => r.id === id);
    if (row) {
      row.status = status;
      await writeLocal(rows);
    }
    return;
  }
  const { error } = await sb().from("submissions").update({ status }).eq("id", id);
  if (error) throw new Error(error.message);
}

/** Short-lived URLs the admin's browser can display (the bucket itself is private). */
export async function getPhotoUrls(paths: string[]): Promise<string[]> {
  if (!paths.length) return [];
  if (useLocalStorage) return paths.map((p) => `/api/local-upload?path=${encodeURIComponent(p)}`);
  const { data, error } = await sb().storage.from(config.photoBucket).createSignedUrls(paths, 60 * 60);
  if (error || !data) return [];
  return data.map((d) => d.signedUrl ?? "");
}
