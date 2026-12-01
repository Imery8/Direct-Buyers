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
  status_changed_at: string;
  photos_removed_at: string | null;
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
  statusChangedAt: r.status_changed_at ?? r.created_at,
  photosRemovedAt: r.photos_removed_at ?? null,
});

// ---------- Local disk ----------

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "submissions.json");
export const LOCAL_UPLOAD_DIR = path.join(DATA_DIR, "uploads");

async function readLocal(): Promise<Submission[]> {
  try {
    const rows: Submission[] = JSON.parse(await fs.readFile(DB_FILE, "utf8"));
    // Rows saved before the cleanup feature existed lack these fields.
    return rows.map((r) => ({ ...r, statusChangedAt: r.statusChangedAt ?? r.createdAt, photosRemovedAt: r.photosRemovedAt ?? null }));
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
    const now = new Date().toISOString();
    const sub: Submission = { ...input, id: randomUUID(), createdAt: now, status: "new", statusChangedAt: now, photosRemovedAt: null };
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
    if (row && row.status !== status) {
      row.status = status;
      row.statusChangedAt = new Date().toISOString();
      await writeLocal(rows);
    }
    return;
  }
  // Only touch rows whose status actually changes, so re-clicking "Passed" doesn't restart its 30-day clock.
  const { error } = await sb()
    .from("submissions")
    .update({ status, status_changed_at: new Date().toISOString() })
    .eq("id", id)
    .neq("status", status);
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

// ---------- Daily maintenance (see /api/cron/daily) ----------

const folderOf = (photoPath: string) => photoPath.split("/").slice(0, 2).join("/"); // "submissions/<uuid>"
const MAX_FOLDERS_PER_RUN = 200; // limits how much one run can ever delete

/** A tiny read so the database registers activity (free Supabase projects pause after a quiet week). */
export async function pingDatabase(): Promise<number> {
  if (useLocalStorage) return (await readLocal()).length;
  const { count, error } = await sb().from("submissions").select("id", { count: "exact", head: true });
  if (error) throw new Error(`Database ping failed: ${error.message}`);
  return count ?? 0;
}

/**
 * Delete the photos of offers marked "Passed" more than `days` ago.
 * The offer itself is kept (car, price, seller, comments) and stamped with photos_removed_at.
 */
export async function removePhotosOfOldPassedOffers(days: number): Promise<{ offers: number; files: number }> {
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

  if (useLocalStorage) {
    const rows = await readLocal();
    let offers = 0, files = 0;
    for (const r of rows) {
      if (r.status !== "passed" || r.photosRemovedAt || r.statusChangedAt > cutoff || !r.photos.length) continue;
      for (const p of r.photos) await fs.rm(path.join(LOCAL_UPLOAD_DIR, p), { force: true });
      files += r.photos.length;
      offers++;
      r.photos = [];
      r.photosRemovedAt = new Date().toISOString();
    }
    if (offers) await writeLocal(rows);
    return { offers, files };
  }

  const { data, error } = await sb()
    .from("submissions")
    .select("id, photos")
    .eq("status", "passed")
    .is("photos_removed_at", null)
    .lt("status_changed_at", cutoff)
    .limit(MAX_FOLDERS_PER_RUN);
  if (error) throw new Error(`Could not find old passed offers: ${error.message}`);

  let offers = 0, files = 0;
  for (const row of data as { id: string; photos: string[] }[]) {
    if (row.photos.length) {
      const { error: rmErr } = await sb().storage.from(config.photoBucket).remove(row.photos);
      if (rmErr) throw new Error(`Could not delete photos for ${row.id}: ${rmErr.message}`);
      files += row.photos.length;
    }
    // Re-check the status in the same update, in case someone un-passed the offer meanwhile.
    const { error: upErr } = await sb()
      .from("submissions")
      .update({ photos: [], photos_removed_at: new Date().toISOString() })
      .eq("id", row.id)
      .eq("status", "passed");
    if (upErr) throw new Error(`Could not mark photos removed for ${row.id}: ${upErr.message}`);
    offers++;
  }
  return { offers, files };
}

/**
 * Delete uploaded photo folders that no offer points to and that are older than `hours`.
 * These come from sellers who uploaded photos but never finished the form, from offers deleted
 * in the Supabase dashboard, or from junk uploads.
 */
export async function removeOrphanedPhotos(hours: number): Promise<{ folders: number; files: number }> {
  const cutoff = Date.now() - hours * 60 * 60 * 1000;

  // Every folder any offer still uses. Built first; if this fails nothing is deleted.
  const inUse = new Set<string>();
  if (useLocalStorage) {
    for (const r of await readLocal()) r.photos.forEach((p) => inUse.add(folderOf(p)));
  } else {
    for (let from = 0; ; from += 1000) {
      const { data, error } = await sb().from("submissions").select("photos").range(from, from + 999);
      if (error) throw new Error(`Could not read offers: ${error.message}`);
      (data as { photos: string[] }[]).forEach((r) => r.photos.forEach((p) => inUse.add(folderOf(p))));
      if (data.length < 1000) break;
    }
  }

  let folders = 0, files = 0;

  if (useLocalStorage) {
    const root = path.join(LOCAL_UPLOAD_DIR, "submissions");
    const names = await fs.readdir(root).catch(() => [] as string[]);
    for (const name of names) {
      if (folders >= MAX_FOLDERS_PER_RUN) break;
      const folder = `submissions/${name}`;
      if (inUse.has(folder)) continue;
      const dir = path.join(root, name);
      const entries = await fs.readdir(dir);
      const stats = await Promise.all(entries.map((e) => fs.stat(path.join(dir, e))));
      if (stats.some((st) => st.mtimeMs > cutoff)) continue;
      await fs.rm(dir, { recursive: true, force: true });
      folders++;
      files += entries.length;
    }
    return { folders, files };
  }

  const bucket = sb().storage.from(config.photoBucket);
  const folderNames: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await bucket.list("submissions", { limit: 1000, offset });
    if (error) throw new Error(`Could not list photo folders: ${error.message}`);
    data.forEach((item) => folderNames.push(item.name));
    if (data.length < 1000) break;
  }

  for (const name of folderNames) {
    if (folders >= MAX_FOLDERS_PER_RUN) break;
    const folder = `submissions/${name}`;
    if (!/^[0-9a-f-]{36}$/.test(name) || inUse.has(folder)) continue;

    const { data: items, error } = await bucket.list(folder, { limit: 100 });
    if (error) throw new Error(`Could not list ${folder}: ${error.message}`);
    if (!items.length) continue;
    // Skip folders with anything recent: a seller may still be filling in the form.
    if (items.some((f) => !f.created_at || new Date(f.created_at).getTime() > cutoff)) continue;

    const { error: rmErr } = await bucket.remove(items.map((f) => `${folder}/${f.name}`));
    if (rmErr) throw new Error(`Could not delete ${folder}: ${rmErr.message}`);
    folders++;
    files += items.length;
  }
  return { folders, files };
}
