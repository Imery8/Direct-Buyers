import "server-only";

export const BUSINESS_NAME = "Direct Auto Buyers";

export const config = {
  supabaseUrl: process.env.SUPABASE_URL ?? "",
  supabaseServiceKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  photoBucket: process.env.SUPABASE_PHOTO_BUCKET ?? "car-photos",

  resendApiKey: process.env.RESEND_API_KEY ?? "",
  emailFrom: process.env.EMAIL_FROM ?? `${BUSINESS_NAME} <onboarding@resend.dev>`,
  notifyEmail: process.env.NOTIFY_EMAIL ?? "",

  siteUrl: (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),

  adminPassword: process.env.ADMIN_PASSWORD ?? "",
  /** Vercel sends this as "Authorization: Bearer <CRON_SECRET>" when it runs the daily job. */
  cronSecret: process.env.CRON_SECRET ?? "",
  /** Days after an offer is marked "Passed" before its photos are deleted. */
  passedPhotoDays: Number(process.env.PASSED_PHOTO_RETENTION_DAYS) || 30,
  /** Hours before uploaded photos that no offer uses are deleted. */
  orphanPhotoHours: Number(process.env.ORPHAN_PHOTO_HOURS ?? 24),
  sessionSecret: process.env.SESSION_SECRET ?? "",
};

/** No Supabase keys → store everything in ./.data so the site runs locally out of the box. */
export const useLocalStorage = !config.supabaseUrl || !config.supabaseServiceKey;

if (useLocalStorage && process.env.NODE_ENV === "production" && !process.env.ALLOW_LOCAL_STORAGE) {
  console.warn(
    "[config] SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set — submissions are being saved to the local disk. " +
      "This will NOT persist on Vercel.",
  );
}
