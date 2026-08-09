-- ============================================================
-- NC Land Ops Maintenance - core schema
-- ============================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role text not null default 'operator' check (role in ('admin','operator')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.equipment (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null default 'other'
    check (type in ('track_loader','attachment','excavator','truck','trailer','other')),
  make text,
  model text,
  year int,
  identifier text,
  meter_type text not null default 'hours'
    check (meter_type in ('hours','miles','none')),
  current_meter numeric not null default 0,
  active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.checklist_items (
  id uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references public.equipment(id) on delete cascade,
  label text not null,
  category text,
  sort_order int not null default 0,
  requires_photo_on_fail boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists idx_checklist_items_equipment on public.checklist_items(equipment_id);

create table if not exists public.inspections (
  id uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references public.equipment(id) on delete cascade,
  operator_id uuid references public.profiles(id) on delete set null,
  performed_at timestamptz not null default now(),
  meter_reading numeric,
  overall_status text not null default 'pass'
    check (overall_status in ('pass','attention','fail')),
  notes text,
  created_by uuid not null default auth.uid() references auth.users(id) on delete set default,
  created_at timestamptz not null default now()
);
create index if not exists idx_inspections_equipment on public.inspections(equipment_id);
create index if not exists idx_inspections_performed on public.inspections(performed_at desc);

create table if not exists public.inspection_items (
  id uuid primary key default gen_random_uuid(),
  inspection_id uuid not null references public.inspections(id) on delete cascade,
  checklist_item_id uuid references public.checklist_items(id) on delete set null,
  label text not null,
  category text,
  status text not null default 'pass' check (status in ('pass','fail','na')),
  note text,
  sort_order int not null default 0
);
create index if not exists idx_inspection_items_inspection on public.inspection_items(inspection_id);

create table if not exists public.faults (
  id uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references public.equipment(id) on delete cascade,
  inspection_id uuid references public.inspections(id) on delete set null,
  inspection_item_id uuid references public.inspection_items(id) on delete set null,
  reported_by uuid references public.profiles(id) on delete set null,
  title text not null,
  description text,
  severity text not null default 'medium'
    check (severity in ('low','medium','high','critical')),
  status text not null default 'open'
    check (status in ('open','in_progress','resolved')),
  resolution_notes text,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_faults_equipment on public.faults(equipment_id);
create index if not exists idx_faults_status on public.faults(status);

create table if not exists public.service_tasks (
  id uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references public.equipment(id) on delete cascade,
  name text not null,
  interval_hours numeric,
  interval_days int,
  last_service_meter numeric,
  last_service_date date,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_service_tasks_equipment on public.service_tasks(equipment_id);

create table if not exists public.attachments (
  id uuid primary key default gen_random_uuid(),
  storage_path text not null,
  inspection_id uuid references public.inspections(id) on delete cascade,
  inspection_item_id uuid references public.inspection_items(id) on delete cascade,
  fault_id uuid references public.faults(id) on delete cascade,
  equipment_id uuid references public.equipment(id) on delete set null,
  caption text,
  uploaded_by uuid not null default auth.uid() references auth.users(id) on delete set default,
  created_at timestamptz not null default now()
);
create index if not exists idx_attachments_fault on public.attachments(fault_id);
create index if not exists idx_attachments_inspection on public.attachments(inspection_id);

-- ---- helper functions -------------------------------------------------------

create or replace function public.is_admin()
returns boolean language sql security definer set search_path = public stable as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and active = true
  );
$$;

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare assigned_role text;
begin
  if not exists (select 1 from public.profiles where role = 'admin') then
    assigned_role := 'admin';
  else
    assigned_role := 'operator';
  end if;
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    assigned_role
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create or replace function public.protect_profile_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (new.role is distinct from old.role) and not public.is_admin() then
    raise exception 'Only admins can change roles';
  end if;
  return new;
end;
$$;

-- ---- triggers ---------------------------------------------------------------

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

drop trigger if exists trg_profiles_role on public.profiles;
create trigger trg_profiles_role
  before update on public.profiles
  for each row execute function public.protect_profile_role();

drop trigger if exists trg_profiles_updated on public.profiles;
create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_equipment_updated on public.equipment;
create trigger trg_equipment_updated before update on public.equipment
  for each row execute function public.set_updated_at();

drop trigger if exists trg_faults_updated on public.faults;
create trigger trg_faults_updated before update on public.faults
  for each row execute function public.set_updated_at();

drop trigger if exists trg_service_tasks_updated on public.service_tasks;
create trigger trg_service_tasks_updated before update on public.service_tasks
  for each row execute function public.set_updated_at();
