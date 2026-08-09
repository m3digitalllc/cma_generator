-- ============================================================
-- Row-level security
-- ============================================================
alter table public.profiles          enable row level security;
alter table public.equipment         enable row level security;
alter table public.checklist_items   enable row level security;
alter table public.inspections       enable row level security;
alter table public.inspection_items  enable row level security;
alter table public.faults            enable row level security;
alter table public.service_tasks     enable row level security;
alter table public.attachments       enable row level security;

-- profiles
create policy "profiles_select_all" on public.profiles
  for select to authenticated using (true);
create policy "profiles_update_self" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles_admin_all" on public.profiles
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- equipment (read: all; write: admin)
create policy "equipment_select_all" on public.equipment
  for select to authenticated using (true);
create policy "equipment_admin_write" on public.equipment
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- checklist_items (read: all; write: admin)
create policy "checklist_select_all" on public.checklist_items
  for select to authenticated using (true);
create policy "checklist_admin_write" on public.checklist_items
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- inspections (read: all; create: any; edit/delete: creator or admin)
create policy "inspections_select_all" on public.inspections
  for select to authenticated using (true);
create policy "inspections_insert" on public.inspections
  for insert to authenticated with check (created_by = auth.uid());
create policy "inspections_update_own" on public.inspections
  for update to authenticated
  using (created_by = auth.uid() or public.is_admin())
  with check (created_by = auth.uid() or public.is_admin());
create policy "inspections_delete_own" on public.inspections
  for delete to authenticated
  using (created_by = auth.uid() or public.is_admin());

-- inspection_items (write gated by ownership of parent inspection)
create policy "inspection_items_select_all" on public.inspection_items
  for select to authenticated using (true);
create policy "inspection_items_write" on public.inspection_items
  for all to authenticated
  using (exists (select 1 from public.inspections i
    where i.id = inspection_id and (i.created_by = auth.uid() or public.is_admin())))
  with check (exists (select 1 from public.inspections i
    where i.id = inspection_id and (i.created_by = auth.uid() or public.is_admin())));

-- faults (read/create/update: any authenticated; delete: admin)
create policy "faults_select_all" on public.faults
  for select to authenticated using (true);
create policy "faults_insert" on public.faults
  for insert to authenticated with check (true);
create policy "faults_update" on public.faults
  for update to authenticated using (true) with check (true);
create policy "faults_delete_admin" on public.faults
  for delete to authenticated using (public.is_admin());

-- service_tasks (read: all; write: admin)
create policy "service_select_all" on public.service_tasks
  for select to authenticated using (true);
create policy "service_admin_write" on public.service_tasks
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- attachments (read: all; insert: uploader; delete: uploader or admin)
create policy "attachments_select_all" on public.attachments
  for select to authenticated using (true);
create policy "attachments_insert" on public.attachments
  for insert to authenticated with check (uploaded_by = auth.uid());
create policy "attachments_delete" on public.attachments
  for delete to authenticated using (uploaded_by = auth.uid() or public.is_admin());
