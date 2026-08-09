-- Starter fleet + checklists for NC Land Ops. Safe to run once; it no-ops if any
-- equipment already exists. Everything here is editable in-app by an admin.
do $$
declare
  v_loader uuid; v_mulcher uuid; v_excavator uuid; v_truck uuid; v_trailer uuid;
begin
  if exists (select 1 from public.equipment) then
    raise notice 'Equipment already present, skipping seed';
    return;
  end if;

  insert into public.equipment (name, type, meter_type, current_meter, notes)
    values ('Compact Track Loader','track_loader','hours',0,'Primary mulching / grading machine') returning id into v_loader;
  insert into public.equipment (name, type, meter_type, notes)
    values ('Mulching Head Attachment','attachment','none','Runs on the track loader') returning id into v_mulcher;
  insert into public.equipment (name, type, meter_type, current_meter)
    values ('Mini Excavator','excavator','hours',0) returning id into v_excavator;
  insert into public.equipment (name, type, meter_type, current_meter)
    values ('Truck','truck','miles',0) returning id into v_truck;
  insert into public.equipment (name, type, meter_type)
    values ('Trailer','trailer','none') returning id into v_trailer;

  insert into public.checklist_items (equipment_id, category, label, sort_order, requires_photo_on_fail) values
   (v_loader,'Fluids','Engine oil level',1,false),
   (v_loader,'Fluids','Hydraulic fluid level',2,false),
   (v_loader,'Fluids','Coolant level',3,false),
   (v_loader,'Fluids','Fuel level / DEF (if equipped)',4,false),
   (v_loader,'Undercarriage','Track tension & condition',5,true),
   (v_loader,'Undercarriage','Rollers & idlers free of debris',6,false),
   (v_loader,'Undercarriage','Undercarriage cleaned of mud/debris',7,false),
   (v_loader,'Hydraulics','Hoses & couplers - no leaks',8,true),
   (v_loader,'Hydraulics','Quick-attach latched & secure',9,false),
   (v_loader,'Safety','Seatbelt & ROPS/cab intact',10,false),
   (v_loader,'Safety','Lights & backup alarm working',11,false),
   (v_loader,'Safety','Horn working',12,false),
   (v_loader,'Safety','Fire extinguisher present & charged',13,false),
   (v_loader,'General','All grease points lubricated',14,false),
   (v_loader,'General','Air filter indicator OK',15,false),
   (v_loader,'General','Windows / mirrors clean',16,false),
   (v_loader,'General','Walkaround - no new damage',17,true),
   (v_mulcher,'Cutting','Teeth / tools condition & tightness',1,true),
   (v_mulcher,'Cutting','Rotor spins freely, bearings OK',2,false),
   (v_mulcher,'Hydraulics','Hoses & couplers - no leaks',3,true),
   (v_mulcher,'Drive','Belt tension & condition',4,false),
   (v_mulcher,'Structure','Housing / skid - no cracks',5,true),
   (v_mulcher,'Structure','Push bar / hood / deflector condition',6,false),
   (v_mulcher,'General','Grease points lubricated',7,false),
   (v_mulcher,'General','Debris cleared from housing',8,false),
   (v_excavator,'Fluids','Engine oil level',1,false),
   (v_excavator,'Fluids','Hydraulic fluid level',2,false),
   (v_excavator,'Fluids','Coolant level',3,false),
   (v_excavator,'Fluids','Fuel level',4,false),
   (v_excavator,'Undercarriage','Track tension & condition',5,true),
   (v_excavator,'Undercarriage','Rollers & idlers free of debris',6,false),
   (v_excavator,'Undercarriage','Undercarriage cleaned',7,false),
   (v_excavator,'Hydraulics','Boom / arm / bucket cylinders - no leaks',8,true),
   (v_excavator,'Hydraulics','Hoses & couplers - no leaks',9,true),
   (v_excavator,'Hydraulics','Bucket teeth & pins secure',10,false),
   (v_excavator,'Safety','Seatbelt & cab intact',11,false),
   (v_excavator,'Safety','Lights & alarm working',12,false),
   (v_excavator,'Safety','Horn working',13,false),
   (v_excavator,'General','Grease all pivot points',14,false),
   (v_excavator,'General','Swing bearing / house bolts OK',15,false),
   (v_excavator,'General','Walkaround - no new damage',16,true),
   (v_truck,'Fluids','Engine oil level',1,false),
   (v_truck,'Fluids','Coolant level',2,false),
   (v_truck,'Fluids','Washer fluid',3,false),
   (v_truck,'Fluids','Fuel / DEF level',4,false),
   (v_truck,'Tires & Wheels','Tire pressure & tread',5,true),
   (v_truck,'Tires & Wheels','Lug nuts tight',6,false),
   (v_truck,'Tires & Wheels','Spare tire present & inflated',7,false),
   (v_truck,'Lights & Electrical','Headlights & taillights',8,false),
   (v_truck,'Lights & Electrical','Turn signals & brake lights',9,false),
   (v_truck,'Lights & Electrical','No dash warning lights',10,false),
   (v_truck,'Safety','Seatbelts working',11,false),
   (v_truck,'Safety','Horn working',12,false),
   (v_truck,'Safety','Wipers working',13,false),
   (v_truck,'Safety','Mirrors adjusted & intact',14,false),
   (v_truck,'General','Brakes feel firm',15,false),
   (v_truck,'General','No fluid leaks under truck',16,true),
   (v_truck,'General','Registration & insurance in cab',17,false),
   (v_trailer,'Tires & Wheels','Tire pressure & tread',1,true),
   (v_trailer,'Tires & Wheels','Lug nuts tight',2,false),
   (v_trailer,'Tires & Wheels','Spare tire present',3,false),
   (v_trailer,'Lights & Electrical','Running / brake / turn lights',4,false),
   (v_trailer,'Lights & Electrical','7-pin connector clean & working',5,false),
   (v_trailer,'Coupler & Hitch','Coupler & hitch secure',6,false),
   (v_trailer,'Coupler & Hitch','Safety chains attached',7,false),
   (v_trailer,'Coupler & Hitch','Breakaway cable & battery OK',8,false),
   (v_trailer,'Structure','Deck condition',9,true),
   (v_trailer,'Structure','Ramps / gate latches working',10,false),
   (v_trailer,'General','Tie-down points & straps present',11,false),
   (v_trailer,'General','Wheel bearings / hubs OK',12,false);

  insert into public.service_tasks (equipment_id, name, interval_hours, interval_days, last_service_meter, last_service_date) values
   (v_loader,'Engine oil & filter',250,180,0,current_date),
   (v_loader,'Hydraulic oil & filter',1000,null,0,current_date),
   (v_loader,'Air filter',500,null,0,current_date),
   (v_excavator,'Engine oil & filter',250,180,0,current_date),
   (v_excavator,'Hydraulic oil & filter',2000,null,0,current_date),
   (v_truck,'Oil change',5000,180,0,current_date),
   (v_truck,'Tire rotation',7500,null,0,current_date);

  insert into public.service_tasks (equipment_id, name, interval_hours, interval_days, last_service_date) values
   (v_trailer,'Repack wheel bearings',null,365,current_date),
   (v_mulcher,'Inspect / replace teeth',null,90,current_date);
end $$;
