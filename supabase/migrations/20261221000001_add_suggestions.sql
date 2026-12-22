-- User-submitted suggestions / issue reports, reviewed by the app owner.
-- Written and read only server-side via the service role; RLS is enabled with
-- no policies so the Data API never exposes these rows to regular users.
create table if not exists public.suggestions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references auth.users(id) on delete set null,
  user_email  text,
  user_name   text,
  message     text not null check (char_length(message) between 1 and 5000),
  page_url    text,
  status      text not null default 'new'
              check (status in ('new', 'planned', 'done', 'declined')),
  created_at  timestamptz not null default now()
);

create index if not exists suggestions_created_at_idx on public.suggestions (created_at desc);

alter table public.suggestions enable row level security;

grant select, insert, update, delete on public.suggestions to service_role;
