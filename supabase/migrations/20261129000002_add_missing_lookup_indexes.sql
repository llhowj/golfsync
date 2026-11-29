-- group_members.invited_email is scanned on every dashboard page load (to
-- link newly-registered users to their invited rows), and profiles.email is
-- scanned whenever a player is added to a group or the owner alert fires.
-- Neither had an index, so both scans got slower as the tables grew.
create index if not exists group_members_invited_email_idx
  on public.group_members (invited_email)
  where invited_email is not null;

create index if not exists profiles_email_idx
  on public.profiles (email);
