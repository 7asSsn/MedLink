-- Run once in a dedicated staging project. No direct browser access.
begin;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('medlink-private','medlink-private',false,10485760,array['image/png','image/jpeg','application/pdf']);
create policy medlink_server_only on storage.objects as restrictive for all to anon, authenticated
using (bucket_id <> 'medlink-private') with check (bucket_id <> 'medlink-private');
commit;
