begin;

-- Labels are private CMS data, separate from the public Storage object and its URL.
create table if not exists public.content_media_names (
  object_id uuid primary key,
  storage_path text not null check (char_length(storage_path) between 1 and 1024),
  original_file_name text check (char_length(original_file_name) between 1 and 255 and btrim(original_file_name) <> ''),
  display_name text check (char_length(display_name) between 1 and 255 and btrim(display_name) <> '')
);

alter table public.content_media_names enable row level security;
revoke all on public.content_media_names from public, anon, authenticated;
grant select, insert, update on public.content_media_names to service_role;

insert into public.app_schema_versions(version, description)
values ('202612240001', 'Private display labels and original filenames for content media')
on conflict (version) do update set description = excluded.description;

commit;
