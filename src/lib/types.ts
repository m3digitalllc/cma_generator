// Domain types mirroring the Supabase schema.

export type Role = 'admin' | 'operator'
export type EquipmentType =
  | 'track_loader'
  | 'attachment'
  | 'excavator'
  | 'truck'
  | 'trailer'
  | 'other'
export type MeterType = 'hours' | 'miles' | 'none'
export type ItemStatus = 'pass' | 'fail' | 'na'
export type OverallStatus = 'pass' | 'attention' | 'fail'
export type Severity = 'low' | 'medium' | 'high' | 'critical'
export type FaultStatus = 'open' | 'in_progress' | 'resolved'

export interface Profile {
  id: string
  full_name: string
  role: Role
  active: boolean
  created_at: string
  updated_at: string
}

export interface Equipment {
  id: string
  name: string
  type: EquipmentType
  make: string | null
  model: string | null
  year: number | null
  identifier: string | null
  meter_type: MeterType
  current_meter: number
  active: boolean
  notes: string | null
  created_at: string
  updated_at: string
}

export interface ChecklistItem {
  id: string
  equipment_id: string
  label: string
  category: string | null
  sort_order: number
  requires_photo_on_fail: boolean
  active: boolean
  created_at: string
}

export interface Inspection {
  id: string
  equipment_id: string
  operator_id: string | null
  performed_at: string
  meter_reading: number | null
  overall_status: OverallStatus
  notes: string | null
  created_by: string
  created_at: string
}

export interface InspectionItem {
  id: string
  inspection_id: string
  checklist_item_id: string | null
  label: string
  category: string | null
  status: ItemStatus
  note: string | null
  sort_order: number
}

export interface Fault {
  id: string
  equipment_id: string
  inspection_id: string | null
  inspection_item_id: string | null
  reported_by: string | null
  title: string
  description: string | null
  severity: Severity
  status: FaultStatus
  resolution_notes: string | null
  resolved_at: string | null
  created_at: string
  updated_at: string
}

export interface ServiceTask {
  id: string
  equipment_id: string
  name: string
  interval_hours: number | null
  interval_days: number | null
  last_service_meter: number | null
  last_service_date: string | null
  active: boolean
  created_at: string
  updated_at: string
}

export interface Attachment {
  id: string
  storage_path: string
  inspection_id: string | null
  inspection_item_id: string | null
  fault_id: string | null
  equipment_id: string | null
  caption: string | null
  uploaded_by: string
  created_at: string
}

// Minimal Database shape for supabase-js generic typing.
export interface Database {
  public: {
    Tables: {
      profiles: { Row: Profile; Insert: Partial<Profile> & { id: string }; Update: Partial<Profile> }
      equipment: { Row: Equipment; Insert: Partial<Equipment>; Update: Partial<Equipment> }
      checklist_items: { Row: ChecklistItem; Insert: Partial<ChecklistItem>; Update: Partial<ChecklistItem> }
      inspections: { Row: Inspection; Insert: Partial<Inspection>; Update: Partial<Inspection> }
      inspection_items: { Row: InspectionItem; Insert: Partial<InspectionItem>; Update: Partial<InspectionItem> }
      faults: { Row: Fault; Insert: Partial<Fault>; Update: Partial<Fault> }
      service_tasks: { Row: ServiceTask; Insert: Partial<ServiceTask>; Update: Partial<ServiceTask> }
      attachments: { Row: Attachment; Insert: Partial<Attachment>; Update: Partial<Attachment> }
    }
    Views: Record<string, never>
    Functions: { is_admin: { Args: Record<string, never>; Returns: boolean } }
    Enums: Record<string, never>
  }
}

// ---- UI helpers -------------------------------------------------------------

export const EQUIPMENT_TYPE_LABELS: Record<EquipmentType, string> = {
  track_loader: 'Compact Track Loader',
  attachment: 'Attachment',
  excavator: 'Mini Excavator',
  truck: 'Truck',
  trailer: 'Trailer',
  other: 'Other',
}

export const EQUIPMENT_TYPE_EMOJI: Record<EquipmentType, string> = {
  track_loader: '🚜',
  attachment: '🪵',
  excavator: '⛏️',
  truck: '🛻',
  trailer: '🚛',
  other: '🔧',
}

export const SEVERITY_LABELS: Record<Severity, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
}

export const FAULT_STATUS_LABELS: Record<FaultStatus, string> = {
  open: 'Open',
  in_progress: 'In Progress',
  resolved: 'Resolved',
}

export function meterUnit(t: MeterType): string {
  if (t === 'hours') return 'hrs'
  if (t === 'miles') return 'mi'
  return ''
}
