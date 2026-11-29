-- Lets the app owner turn the "new tee time created" system email on/off
-- from their own profile, without affecting any other user.
alter table public.profiles
  add column if not exists tee_time_alert_enabled boolean not null default true;
