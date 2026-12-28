-- Two private buckets. Files are only ever shown through short-lived links made by the server.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('meal-photos', 'meal-photos', false, 1048576, array['image/jpeg', 'image/png', 'image/webp']),
  ('summary-audio', 'summary-audio', false, 5242880, array['audio/mpeg', 'audio/wav'])
on conflict (id) do nothing;

-- Each person can only touch files inside the folder named after their own id.
create policy setbolo_own_files_read on storage.objects for select to authenticated
  using (bucket_id in ('meal-photos', 'summary-audio') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy setbolo_own_files_add on storage.objects for insert to authenticated
  with check (bucket_id in ('meal-photos', 'summary-audio') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy setbolo_own_files_change on storage.objects for update to authenticated
  using (bucket_id in ('meal-photos', 'summary-audio') and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id in ('meal-photos', 'summary-audio') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy setbolo_own_files_delete on storage.objects for delete to authenticated
  using (bucket_id in ('meal-photos', 'summary-audio') and (storage.foldername(name))[1] = (select auth.uid())::text);
