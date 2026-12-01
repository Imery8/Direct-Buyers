-- Direct Auto Buyers: run this once in the Supabase SQL editor.

create table if not exists public.submissions (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  status        text not null default 'new' check (status in ('new', 'contacted', 'bought', 'passed')),

  year          int  not null,
  make          text not null,
  model         text not null,
  mileage       int  not null,
  condition     text check (condition in ('Excellent', 'Good', 'Fair', 'Needs work')),
  asking_price  int  not null,
  comments      text not null default '',

  name          text not null,
  phone         text not null default '',
  email         text not null default '',
  zip           text not null,

  photos        text[] not null default '{}',

  -- Used by the daily cleanup (see src/app/api/cron/daily).
  status_changed_at timestamptz not null default now(),
  photos_removed_at timestamptz
);

create index if not exists submissions_created_at_idx on public.submissions (created_at desc);
create index if not exists submissions_status_idx on public.submissions (status);
create index if not exists submissions_passed_cleanup_idx
  on public.submissions (status_changed_at) where status = 'passed' and photos_removed_at is null;

-- Lock the table down: only the server (service role / secret key) can read or write it.
alter table public.submissions enable row level security;
revoke all on public.submissions from anon, authenticated;
-- Newer Supabase projects don't grant table access automatically, so give the server key what it needs.
grant select, insert, update on public.submissions to service_role;

-- Private bucket for car photos. The site hands out short-lived signed URLs for uploads and viewing.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'car-photos', 'car-photos', false, 15728640,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do nothing;
