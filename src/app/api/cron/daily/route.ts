import { NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "node:crypto";
import { config } from "@/lib/config";
import { pingDatabase, removeOrphanedPhotos, removePhotosOfOldPassedOffers } from "@/lib/store";

/**
 * Daily maintenance, run by Vercel Cron (see vercel.json, 10:00 UTC ≈ 4–5 AM Central).
 *  1. Touch the database so a free Supabase project never looks inactive.
 *  2. Delete photos of offers marked "Passed" more than PASSED_PHOTO_RETENTION_DAYS (30) days ago.
 *  3. Delete uploaded photos that no offer uses, once they're over a day old.
 * Only runs with the right CRON_SECRET; everyone else gets a 401.
 */

function authorized(req: Request) {
  if (!config.cronSecret) return false;
  const got = createHash("sha256").update(req.headers.get("authorization") ?? "").digest();
  const want = createHash("sha256").update(`Bearer ${config.cronSecret}`).digest();
  return timingSafeEqual(got, want);
}

export async function GET(req: Request) {
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const result: Record<string, unknown> = {};
  try {
    result.offersInDatabase = await pingDatabase();
    result.passedOffersCleaned = await removePhotosOfOldPassedOffers(config.passedPhotoDays);
    result.orphanedPhotosCleaned = await removeOrphanedPhotos(config.orphanPhotoHours);
  } catch (err) {
    console.error("[cron] daily maintenance failed", err, result);
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : String(err), ...result }, { status: 500 });
  }

  console.log("[cron] daily maintenance", JSON.stringify(result));
  return NextResponse.json({ ok: true, ...result });
}
