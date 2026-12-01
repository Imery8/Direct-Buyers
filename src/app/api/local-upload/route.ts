import { promises as fs } from "node:fs";
import path from "node:path";
import { useLocalStorage } from "@/lib/config";
import { LOCAL_UPLOAD_DIR } from "@/lib/store";
import { isAdmin } from "@/lib/auth";
import { MAX_PHOTO_BYTES, PHOTO_PATH_RE } from "@/lib/validation";

/**
 * Only used when Supabase isn't configured (local development).
 * PUT stores a photo; GET serves it to a logged-in admin.
 */

const TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  heif: "image/heif",
};

function resolve(req: Request) {
  const p = new URL(req.url).searchParams.get("path") ?? "";
  if (!useLocalStorage || !PHOTO_PATH_RE.test(p)) return null;
  return { file: path.join(LOCAL_UPLOAD_DIR, p), ext: p.split(".").pop()! };
}

export async function PUT(req: Request) {
  const target = resolve(req);
  if (!target) return new Response("Not found", { status: 404 });

  const exists = await fs.stat(target.file).then(() => true, () => false);
  if (exists) return new Response("Already uploaded", { status: 409 });

  const bytes = Buffer.from(await req.arrayBuffer());
  if (!bytes.length || bytes.length > MAX_PHOTO_BYTES) return new Response("Bad size", { status: 413 });

  await fs.mkdir(path.dirname(target.file), { recursive: true });
  await fs.writeFile(target.file, bytes);
  return new Response(null, { status: 200 });
}

export async function GET(req: Request) {
  const target = resolve(req);
  if (!target || !(await isAdmin())) return new Response("Not found", { status: 404 });
  try {
    const bytes = await fs.readFile(target.file);
    return new Response(bytes, {
      headers: { "Content-Type": TYPES[target.ext] ?? "application/octet-stream", "Cache-Control": "private, max-age=3600" },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
