-- Direct Auto Buyers — run once in the Supabase SQL editor (after schema.sql).
-- Adds what the daily cleanup needs: when an offer's status last changed, and when its photos were removed.

alter table public.submissions
  add column if not exists status_changed_at timestamptz not null default now(),
  add column if not exists photos_removed_at timestamptz;

-- Existing offers: treat their status as set when they were submitted.
update public.submissions set status_changed_at = created_at where status_changed_at > created_at;

create index if not exists submissions_passed_cleanup_idx
  on public.submissions (status_changed_at) where status = 'passed' and photos_removed_at is null;
