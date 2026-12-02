-- Fresh Supabase projects do not automatically grant Data API privileges to
-- service_role. Give only the server operations required by this project;
-- RLS and grants for anon and authenticated are unchanged.
grant select on public.app_schema_versions, public.daily_visit_counts, public.ai_daily_usage
  to service_role;

grant select, insert, update on public.admin_profiles, public.tour_projects
  to service_role;

grant select, insert on public.admin_audit_logs, public.content_revisions, public.tour_revisions
  to service_role;

grant select, insert, delete on public.tour_assets
  to service_role;

grant select, insert, update, delete on public.faculties, public.programs, public.activities, public.hotspot_contents
  to service_role;
