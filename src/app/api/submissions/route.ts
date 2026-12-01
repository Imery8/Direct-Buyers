import { NextResponse } from "next/server";
import { validateSubmission } from "@/lib/validation";
import { createSubmission } from "@/lib/store";
import { sendNewSubmissionEmail } from "@/lib/email";
import { clientIp, rateLimit } from "@/lib/rate-limit";

/** Step 2 of submitting: photos are uploaded, now save the offer and notify the business. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  // Honeypot: real people never see or fill this field. Pretend success for bots.
  if (typeof body.website === "string" && body.website.trim()) return NextResponse.json({ ok: true });

  if (!rateLimit(`submit:${clientIp(req.headers)}`, 5, 60 * 60 * 1000))
    return NextResponse.json({ error: "Too many submissions. Please try again later." }, { status: 429 });

  if (body.consent !== true)
    return NextResponse.json({ errors: { consent: "Please agree so we can contact you" } }, { status: 400 });

  const result = validateSubmission(body);
  if (!result.ok) return NextResponse.json({ errors: result.errors }, { status: 400 });

  let sub;
  try {
    sub = await createSubmission(result.data);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Something went wrong saving your offer. Please try again." }, { status: 500 });
  }

  // The offer is saved even if the email fails; it will still be in the admin inbox.
  try {
    await sendNewSubmissionEmail(sub);
  } catch (err) {
    console.error("[email] failed to send notification", err);
  }

  return NextResponse.json({ ok: true });
}
