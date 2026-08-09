-- Private bucket for equipment / fault / inspection photos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'equipment-photos', 'equipment-photos', false, 10485760,
  array['image/jpeg','image/png','image/webp','image/heic','image/heif']
)
on conflict (id) do update
  set file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "equipment_photos_read"
  on storage.objects for select to authenticated
  using (bucket_id = 'equipment-photos');

create policy "equipment_photos_insert"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'equipment-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "equipment_photos_update"
  on storage.objects for update to authenticated
  using (bucket_id = 'equipment-photos' and owner = auth.uid());

create policy "equipment_photos_delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'equipment-photos' and owner = auth.uid());
