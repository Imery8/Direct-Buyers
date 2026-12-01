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
2. **Resend:** create an account, verify the business's domain, and create an API key.
3. **Vercel:** import the repo and set these environment variables:
   - `ADMIN_PASSWORD`
   - `SESSION_SECRET`: generate with `openssl rand -hex 32`
   - `SITE_URL`: e.g. `https://directautobuyers.com`
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `RESEND_API_KEY`
   - `NOTIFY_EMAIL`: who gets offer emails (comma-separate several)
   - `EMAIL_FROM` (optional): e.g. `Direct Auto Buyers <offers@yourdomain.com>` once a domain is verified in Resend; defaults to Resend's test sender
   - `BUSINESS_TIMEZONE` (optional): time zone for inbox dates, defaults to `America/Chicago`
4. Deploy, submit a test car, and check that the email arrives and its link opens the offer.

The service role key stays on the server only. The browser never sees it.
