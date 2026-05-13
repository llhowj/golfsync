-- Explicit Data API grants required by Supabase from May 30, 2026.
-- New projects will no longer expose public schema tables automatically.
-- RLS policies remain the actual security boundary; these grants are the table-level gate.

-- Tables written/read by authenticated users
grant select, insert, update, delete on public.groups             to authenticated;
grant select, insert, update, delete on public.profiles           to authenticated;
grant select, insert, update, delete on public.group_members      to authenticated;
grant select, insert, update, delete on public.tee_times          to authenticated;
grant select, insert, update, delete on public.invites            to authenticated;
grant select, insert, update, delete on public.rsvps              to authenticated;
grant select, insert, update, delete on public.polls              to authenticated;
grant select, insert, update, delete on public.poll_responses     to authenticated;
grant select, insert, update, delete on public.tee_time_proposals to authenticated;
grant select, insert, update, delete on public.proposal_responses to authenticated;
grant select, insert, update, delete on public.roster_groups      to authenticated;
grant select, insert, update, delete on public.roster_group_members to authenticated;
grant select, insert, update, delete on public.tee_time_watches   to authenticated;
grant select, insert, update, delete on public.watch_alerts       to authenticated;

-- Server-only tables: authenticated users only need to read
grant select                         on public.notifications      to authenticated;
grant select                         on public.deadline_alerts    to authenticated;

-- Service role (used by createAdminClient — bypasses RLS, needs table-level grant too)
grant select, insert, update, delete on public.groups             to service_role;
grant select, insert, update, delete on public.profiles           to service_role;
grant select, insert, update, delete on public.group_members      to service_role;
grant select, insert, update, delete on public.tee_times          to service_role;
grant select, insert, update, delete on public.invites            to service_role;
grant select, insert, update, delete on public.rsvps              to service_role;
grant select, insert, update, delete on public.polls              to service_role;
grant select, insert, update, delete on public.poll_responses     to service_role;
grant select, insert, update, delete on public.tee_time_proposals to service_role;
grant select, insert, update, delete on public.proposal_responses to service_role;
grant select, insert, update, delete on public.roster_groups      to service_role;
grant select, insert, update, delete on public.roster_group_members to service_role;
grant select, insert, update, delete on public.tee_time_watches   to service_role;
grant select, insert, update, delete on public.watch_alerts       to service_role;
grant select, insert, update, delete on public.notifications      to service_role;
grant select, insert, update, delete on public.deadline_alerts    to service_role;
