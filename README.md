# Direct Auto Buyers

A one-page website where people submit their car to Direct Auto Buyers: photos, asking price, comments and contact info. The business gets an email for each offer with a link to a private inbox at `/admin`.

## What's here

| Page | What it does |
|---|---|
| `/` | Landing page with the "Send us your car" form |
| `/thank-you` | Confirmation after submitting |
| `/privacy` | Plain-language privacy policy (have the business review it) |
| `/admin` | Password-protected inbox of offers, filterable by status |
| `/admin/[id]` | One offer: photos, details, call/text/email buttons, status (New → Contacted → Bought / Passed) |

**How a submission works:**
1. The browser shrinks photos to about 1600px JPEGs.
2. It asks `/api/uploads` for signed upload URLs and uploads the photos directly to storage. This avoids the request size limits on hosting.
3. It posts the form to `/api/submissions`, which checks the data, saves it, and emails the business.

**Spam protection:** a hidden honeypot field, a per-IP rate limit, server-side checks on every field, and photo paths that only the server can generate.

## Run it locally

```bash
npm install
npm run dev
```

Open http://localhost:3000. With no Supabase or Resend keys:
- Offers and photos are saved to `./.data/`.
- Notification emails are printed to the terminal.
- The admin password comes from `ADMIN_PASSWORD` in `.env.local`. See "Go live" below for the full list of settings.

## Go live (Vercel + Supabase + Resend)

1. **Supabase:** create a project. In the SQL editor, run [`supabase/schema.sql`](supabase/schema.sql). It creates the `submissions` table and a private `car-photos` bucket. Then copy the project URL and **service role** key from Project Settings → API.
2. **Resend:** create an account, verify the domain (`directautobuyersusa.com`, DNS records live in Vercel), and create an API key.
3. **Vercel:** import the repo and set these environment variables:
   - `ADMIN_PASSWORD`
   - `SESSION_SECRET`: generate with `openssl rand -hex 32`
   - `SITE_URL`: `https://www.directautobuyersusa.com`
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `RESEND_API_KEY`
   - `CRON_SECRET`: generate with `openssl rand -hex 32`. Lets Vercel run the daily job (see below).
   - `NOTIFY_EMAIL`: who gets offer emails (comma-separate several)
   - `EMAIL_FROM` (optional): `Direct Auto Buyers <offers@directautobuyersusa.com>` (domain verified in Resend); defaults to Resend's test sender
   - `BUSINESS_TIMEZONE` (optional): time zone for inbox dates, defaults to `America/Chicago`
   - `PASSED_PHOTO_RETENTION_DAYS` (optional): days before photos of "Passed" offers are deleted, defaults to `30`
   - `ORPHAN_PHOTO_HOURS` (optional): hours before uploaded photos that no offer uses are deleted, defaults to `24`
4. Deploy, submit a test car, and check that the email arrives and its link opens the offer.

The service role key stays on the server only. The browser never sees it.

## Daily maintenance

[`vercel.json`](vercel.json) tells Vercel to call `/api/cron/daily` every day at 10:00 UTC (about 4–5 AM Central). It only runs with the right `CRON_SECRET`. Each run:
1. Reads from the database, so a free Supabase project never pauses for inactivity.
2. Deletes the photos of offers marked **Passed** more than 30 days ago. The offer details are kept, and the inbox shows when the photos were removed.
3. Deletes uploaded photos that no offer uses (abandoned forms, junk uploads, offers deleted in Supabase) once they're 24 hours old.

Each run touches at most 200 offers or folders. Results appear in Vercel → Logs (search for `[cron]`).

**Upgrading an existing database:** if you ran `schema.sql` before this feature existed, also run [`supabase/migrations/002_photo_cleanup.sql`](supabase/migrations/002_photo_cleanup.sql).
