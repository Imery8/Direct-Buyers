import { NextResponse } from "next/server";
import { ALLOWED_EXTS, createUploadTargets } from "@/lib/store";
import { MAX_PHOTOS } from "@/lib/validation";
import { clientIp, rateLimit } from "@/lib/rate-limit";

/** Step 1 of submitting: the browser asks where to upload its photos. */
export async function POST(req: Request) {
  if (!rateLimit(`uploads:${clientIp(req.headers)}`, 20, 60 * 60 * 1000))
    return NextResponse.json({ error: "Too many attempts. Please try again later." }, { status: 429 });

  const body = (await req.json().catch(() => null)) as { exts?: unknown } | null;
  const exts = Array.isArray(body?.exts) ? body.exts : [];
  if (
    exts.length < 1 ||
    exts.length > MAX_PHOTOS ||
    !exts.every((e) => typeof e === "string" && (ALLOWED_EXTS as readonly string[]).includes(e))
  )
    return NextResponse.json({ error: "Invalid photo list" }, { status: 400 });

  try {
    return NextResponse.json({ targets: await createUploadTargets(exts as string[]) });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Photo upload is unavailable right now." }, { status: 500 });
  }
}
