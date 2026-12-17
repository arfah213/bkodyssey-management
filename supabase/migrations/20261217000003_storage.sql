-- Private bucket for script files. Object path: <owner_id>/<project_id>/<file>.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'scripts', 'scripts', false, 26214400,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif'
  ]
)
on conflict (id) do update
set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy scripts_files_select_own on storage.objects for select to authenticated
using (bucket_id = 'scripts' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy scripts_files_insert_own on storage.objects for insert to authenticated
with check (bucket_id = 'scripts' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy scripts_files_update_own on storage.objects for update to authenticated
using (bucket_id = 'scripts' and (storage.foldername(name))[1] = (select auth.uid())::text)
with check (bucket_id = 'scripts' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy scripts_files_delete_own on storage.objects for delete to authenticated
using (bucket_id = 'scripts' and (storage.foldername(name))[1] = (select auth.uid())::text);
