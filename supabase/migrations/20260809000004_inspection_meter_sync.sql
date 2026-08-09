-- Advance an equipment's meter from its inspection reading (never decrease).
-- Runs as definer so operators keep the meter current without direct write
-- access to the equipment table.
create or replace function public.sync_equipment_meter()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.meter_reading is not null then
    update public.equipment
      set current_meter = greatest(current_meter, new.meter_reading)
      where id = new.equipment_id and meter_type <> 'none';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_inspection_meter on public.inspections;
create trigger trg_inspection_meter
  after insert on public.inspections
  for each row execute function public.sync_equipment_meter();
