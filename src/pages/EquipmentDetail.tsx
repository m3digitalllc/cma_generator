import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import type {
  ChecklistItem,
  Equipment,
  Fault,
  Inspection,
  ServiceTask,
} from '../lib/types'
import {
  EQUIPMENT_TYPE_EMOJI,
  EQUIPMENT_TYPE_LABELS,
  meterUnit,
} from '../lib/types'
import {
  computeServiceDue,
  formatDate,
  formatDateTime,
  todayISODate,
} from '../lib/utils'
import {
  Badge,
  EmptyState,
  FaultStatusBadge,
  Modal,
  OverallStatusBadge,
  Spinner,
} from '../components/ui'
import { EquipmentForm } from './EquipmentList'

export default function EquipmentDetail() {
  const { id } = useParams<{ id: string }>()
  const { isAdmin } = useAuth()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
  const [equip, setEquip] = useState<Equipment | null>(null)
  const [checklist, setChecklist] = useState<ChecklistItem[]>([])
  const [services, setServices] = useState<ServiceTask[]>([])
  const [inspections, setInspections] = useState<Inspection[]>([])
  const [faults, setFaults] = useState<Fault[]>([])

  const [showEdit, setShowEdit] = useState(false)
  const [showMeter, setShowMeter] = useState(false)
  const [editItem, setEditItem] = useState<ChecklistItem | 'new' | null>(null)
  const [editService, setEditService] = useState<ServiceTask | 'new' | null>(null)

  const load = useCallback(async () => {
    if (!id) return
    const [eq, cl, sv, ins, fa] = await Promise.all([
      supabase.from('equipment').select('*').eq('id', id).maybeSingle(),
      supabase
        .from('checklist_items')
        .select('*')
        .eq('equipment_id', id)
        .order('sort_order')
        .order('created_at'),
      supabase.from('service_tasks').select('*').eq('equipment_id', id).order('name'),
      supabase
        .from('inspections')
        .select('*')
        .eq('equipment_id', id)
        .order('performed_at', { ascending: false })
        .limit(5),
      supabase
        .from('faults')
        .select('*')
        .eq('equipment_id', id)
        .in('status', ['open', 'in_progress'])
        .order('created_at', { ascending: false }),
    ])
    setEquip(eq.data)
    setChecklist(cl.data ?? [])
    setServices(sv.data ?? [])
    setInspections(ins.data ?? [])
    setFaults(fa.data ?? [])
    setLoading(false)
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  if (loading) return <Spinner label="Loading…" />
  if (!equip)
    return <EmptyState icon="❓" title="Equipment not found" />

  async function deleteItem(itemId: string) {
    if (!confirm('Delete this checklist item?')) return
    await supabase.from('checklist_items').delete().eq('id', itemId)
    load()
  }
  async function deleteService(sid: string) {
    if (!confirm('Delete this service schedule?')) return
    await supabase.from('service_tasks').delete().eq('id', sid)
    load()
  }
  async function markServiced(task: ServiceTask) {
    await supabase
      .from('service_tasks')
      .update({
        last_service_meter: equip!.meter_type === 'none' ? task.last_service_meter : equip!.current_meter,
        last_service_date: todayISODate(),
      })
      .eq('id', task.id)
    load()
  }

  return (
    <div className="space-y-5">
      <div>
        <Link to="/equipment" className="text-sm text-brand-700">← All equipment</Link>
      </div>

      {/* Header */}
      <div className="card">
        <div className="flex items-start gap-3">
          <span className="text-4xl">{EQUIPMENT_TYPE_EMOJI[equip.type]}</span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold text-slate-900">{equip.name}</h1>
              {!equip.active && <Badge color="slate">Inactive</Badge>}
            </div>
            <p className="text-sm text-slate-500">{EQUIPMENT_TYPE_LABELS[equip.type]}</p>
            <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
              {equip.make && <Info label="Make" value={equip.make} />}
              {equip.model && <Info label="Model" value={equip.model} />}
              {equip.year && <Info label="Year" value={String(equip.year)} />}
              {equip.identifier && <Info label="Serial/VIN" value={equip.identifier} />}
            </dl>
            {equip.notes && <p className="mt-2 text-sm text-slate-600">{equip.notes}</p>}
          </div>
        </div>

        {equip.meter_type !== 'none' && (
          <div className="mt-3 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
            <div>
              <p className="text-xs text-slate-500">Current {equip.meter_type}</p>
              <p className="text-lg font-bold text-slate-800">
                {equip.current_meter.toLocaleString()} {meterUnit(equip.meter_type)}
              </p>
            </div>
            <button className="btn-secondary" onClick={() => setShowMeter(true)}>
              Update
            </button>
          </div>
        )}

        <div className="mt-3 flex gap-2">
          <Link to={`/inspect/${equip.id}`} className="btn-primary flex-1">
            Start Inspection
          </Link>
          {isAdmin && (
            <button className="btn-secondary" onClick={() => setShowEdit(true)}>
              Edit
            </button>
          )}
        </div>
      </div>

      {/* Open faults */}
      {faults.length > 0 && (
        <Section title="Open faults">
          <div className="space-y-2">
            {faults.map((f) => (
              <Link key={f.id} to="/faults" className="card flex items-center justify-between">
                <div>
                  <p className="font-medium text-slate-800">{f.title}</p>
                  <p className="text-xs text-slate-500">{formatDate(f.created_at)}</p>
                </div>
                <FaultStatusBadge status={f.status} />
              </Link>
            ))}
          </div>
        </Section>
      )}

      {/* Service schedules */}
      <Section
        title="Service schedules"
        action={
          isAdmin ? (
            <button className="text-xs font-medium text-brand-700" onClick={() => setEditService('new')}>
              ＋ Add
            </button>
          ) : undefined
        }
      >
        {services.length === 0 ? (
          <p className="text-sm text-slate-500">No service schedules set.</p>
        ) : (
          <div className="space-y-2">
            {services.map((s) => {
              const due = computeServiceDue(s, equip)
              return (
                <div key={s.id} className="card">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-800">{s.name}</p>
                      <p className="text-xs text-slate-500">
                        {s.interval_hours ? `Every ${s.interval_hours} ${meterUnit(equip.meter_type) || 'hrs'}` : ''}
                        {s.interval_hours && s.interval_days ? ' · ' : ''}
                        {s.interval_days ? `Every ${s.interval_days} days` : ''}
                      </p>
                      <p className="text-xs text-slate-400">
                        Last: {s.last_service_date ? formatDate(s.last_service_date) : '—'}
                        {s.last_service_meter != null ? ` @ ${s.last_service_meter} ${meterUnit(equip.meter_type)}` : ''}
                      </p>
                    </div>
                    <Badge color={due.due ? 'red' : 'green'}>{due.label}</Badge>
                  </div>
                  {isAdmin && (
                    <div className="mt-2 flex gap-3 text-xs">
                      <button className="font-medium text-brand-700" onClick={() => markServiced(s)}>
                        Mark serviced today
                      </button>
                      <button className="text-slate-500" onClick={() => setEditService(s)}>
                        Edit
                      </button>
                      <button className="text-red-600" onClick={() => deleteService(s.id)}>
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </Section>

      {/* Checklist template */}
      <Section
        title="Inspection checklist"
        action={
          isAdmin ? (
            <button className="text-xs font-medium text-brand-700" onClick={() => setEditItem('new')}>
              ＋ Add item
            </button>
          ) : undefined
        }
      >
        {checklist.length === 0 ? (
          <p className="text-sm text-slate-500">
            No checklist items yet.{isAdmin ? ' Add items so operators know what to check.' : ''}
          </p>
        ) : (
          <div className="space-y-1.5">
            {checklist.map((item) => (
              <div key={item.id} className="card flex items-center justify-between py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-800">{item.label}</p>
                  <p className="text-xs text-slate-400">
                    {item.category || 'General'}
                    {item.requires_photo_on_fail ? ' · 📷 on fail' : ''}
                    {!item.active ? ' · inactive' : ''}
                  </p>
                </div>
                {isAdmin && (
                  <div className="flex shrink-0 gap-3 text-xs">
                    <button className="text-slate-500" onClick={() => setEditItem(item)}>Edit</button>
                    <button className="text-red-600" onClick={() => deleteItem(item.id)}>Delete</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* Recent inspections */}
      <Section
        title="Recent inspections"
        action={<Link to="/history" className="text-xs font-medium text-brand-700">View all</Link>}
      >
        {inspections.length === 0 ? (
          <p className="text-sm text-slate-500">No inspections logged yet.</p>
        ) : (
          <div className="space-y-2">
            {inspections.map((i) => (
              <Link key={i.id} to={`/history/${i.id}`} className="card flex items-center justify-between">
                <p className="text-sm text-slate-600">{formatDateTime(i.performed_at)}</p>
                <OverallStatusBadge status={i.overall_status} />
              </Link>
            ))}
          </div>
        )}
      </Section>

      {isAdmin && equip.active === false && (
        <button
          className="btn-danger w-full"
          onClick={async () => {
            if (!confirm('Permanently delete this equipment and all its logs?')) return
            await supabase.from('equipment').delete().eq('id', equip.id)
            navigate('/equipment')
          }}
        >
          Delete equipment
        </button>
      )}

      {/* Modals */}
      <Modal open={showEdit} onClose={() => setShowEdit(false)} title="Edit Equipment">
        <EquipmentForm
          existing={equip}
          onSaved={() => {
            setShowEdit(false)
            load()
          }}
        />
      </Modal>

      <Modal open={showMeter} onClose={() => setShowMeter(false)} title="Update Meter Reading">
        <MeterForm
          equip={equip}
          onSaved={() => {
            setShowMeter(false)
            load()
          }}
        />
      </Modal>

      <Modal open={editItem !== null} onClose={() => setEditItem(null)} title={editItem === 'new' ? 'Add Checklist Item' : 'Edit Checklist Item'}>
        {editItem !== null && (
          <ChecklistItemForm
            equipmentId={equip.id}
            existing={editItem === 'new' ? undefined : editItem}
            nextSort={checklist.length}
            onSaved={() => {
              setEditItem(null)
              load()
            }}
          />
        )}
      </Modal>

      <Modal open={editService !== null} onClose={() => setEditService(null)} title={editService === 'new' ? 'Add Service Schedule' : 'Edit Service Schedule'}>
        {editService !== null && (
          <ServiceTaskForm
            equip={equip}
            existing={editService === 'new' ? undefined : editService}
            onSaved={() => {
              setEditService(null)
              load()
            }}
          />
        )}
      </Modal>
    </div>
  )
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-slate-400">{label}</dt>
      <dd className="text-slate-700">{value}</dd>
    </div>
  )
}

function Section({
  title,
  action,
  children,
}: {
  title: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

function MeterForm({ equip, onSaved }: { equip: Equipment; onSaved: () => void }) {
  const [value, setValue] = useState(String(equip.current_meter))
  const [saving, setSaving] = useState(false)
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        setSaving(true)
        await supabase.from('equipment').update({ current_meter: Number(value) || 0 }).eq('id', equip.id)
        setSaving(false)
        onSaved()
      }}
      className="space-y-4"
    >
      <div>
        <label className="label">Current {equip.meter_type} reading</label>
        <input className="input" type="number" step="any" value={value} onChange={(e) => setValue(e.target.value)} autoFocus />
      </div>
      <button className="btn-primary w-full" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
    </form>
  )
}

function ChecklistItemForm({
  equipmentId,
  existing,
  nextSort,
  onSaved,
}: {
  equipmentId: string
  existing?: ChecklistItem
  nextSort: number
  onSaved: () => void
}) {
  const [label, setLabel] = useState(existing?.label ?? '')
  const [category, setCategory] = useState(existing?.category ?? '')
  const [sortOrder, setSortOrder] = useState(String(existing?.sort_order ?? nextSort))
  const [requiresPhoto, setRequiresPhoto] = useState(existing?.requires_photo_on_fail ?? false)
  const [active, setActive] = useState(existing?.active ?? true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        setSaving(true)
        setError(null)
        const payload = {
          equipment_id: equipmentId,
          label: label.trim(),
          category: category.trim() || null,
          sort_order: Number(sortOrder) || 0,
          requires_photo_on_fail: requiresPhoto,
          active,
        }
        const res = existing
          ? await supabase.from('checklist_items').update(payload).eq('id', existing.id)
          : await supabase.from('checklist_items').insert(payload)
        setSaving(false)
        if (res.error) setError(res.error.message)
        else onSaved()
      }}
      className="space-y-4"
    >
      <div>
        <label className="label">Item to check *</label>
        <input className="input" value={label} onChange={(e) => setLabel(e.target.value)} required placeholder="Check engine oil level" autoFocus />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Category</label>
          <input className="input" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Fluids" list="cat-suggestions" />
          <datalist id="cat-suggestions">
            <option value="Fluids" />
            <option value="Safety" />
            <option value="Undercarriage" />
            <option value="Hydraulics" />
            <option value="Tires & Wheels" />
            <option value="Lights & Electrical" />
            <option value="Attachment" />
            <option value="General" />
          </datalist>
        </div>
        <div>
          <label className="label">Order</label>
          <input className="input" type="number" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" checked={requiresPhoto} onChange={(e) => setRequiresPhoto(e.target.checked)} className="h-4 w-4" />
        Require a photo when this fails
      </label>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4" />
        Active
      </label>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button className="btn-primary w-full" disabled={saving}>{saving ? 'Saving…' : 'Save item'}</button>
    </form>
  )
}

function ServiceTaskForm({
  equip,
  existing,
  onSaved,
}: {
  equip: Equipment
  existing?: ServiceTask
  onSaved: () => void
}) {
  const [name, setName] = useState(existing?.name ?? '')
  const [intervalHours, setIntervalHours] = useState(existing?.interval_hours?.toString() ?? '')
  const [intervalDays, setIntervalDays] = useState(existing?.interval_days?.toString() ?? '')
  const [lastMeter, setLastMeter] = useState(
    existing?.last_service_meter?.toString() ?? String(equip.current_meter),
  )
  const [lastDate, setLastDate] = useState(existing?.last_service_date ?? todayISODate())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const meterBased = equip.meter_type !== 'none'

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        setSaving(true)
        setError(null)
        const payload = {
          equipment_id: equip.id,
          name: name.trim(),
          interval_hours: meterBased && intervalHours ? Number(intervalHours) : null,
          interval_days: intervalDays ? Number(intervalDays) : null,
          last_service_meter: meterBased && lastMeter ? Number(lastMeter) : null,
          last_service_date: lastDate || null,
        }
        const res = existing
          ? await supabase.from('service_tasks').update(payload).eq('id', existing.id)
          : await supabase.from('service_tasks').insert(payload)
        setSaving(false)
        if (res.error) setError(res.error.message)
        else onSaved()
      }}
      className="space-y-4"
    >
      <div>
        <label className="label">Service name *</label>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} required placeholder="Engine oil & filter" autoFocus />
      </div>
      <p className="text-xs text-slate-500">Set a meter interval, a day interval, or both. It becomes due when either is reached.</p>
      <div className="grid grid-cols-2 gap-3">
        {meterBased && (
          <div>
            <label className="label">Every ({meterUnit(equip.meter_type)})</label>
            <input className="input" type="number" step="any" value={intervalHours} onChange={(e) => setIntervalHours(e.target.value)} placeholder="250" />
          </div>
        )}
        <div>
          <label className="label">Every (days)</label>
          <input className="input" type="number" value={intervalDays} onChange={(e) => setIntervalDays(e.target.value)} placeholder="90" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {meterBased && (
          <div>
            <label className="label">Last serviced at ({meterUnit(equip.meter_type)})</label>
            <input className="input" type="number" step="any" value={lastMeter} onChange={(e) => setLastMeter(e.target.value)} />
          </div>
        )}
        <div>
          <label className="label">Last serviced date</label>
          <input className="input" type="date" value={lastDate} onChange={(e) => setLastDate(e.target.value)} />
        </div>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button className="btn-primary w-full" disabled={saving}>{saving ? 'Saving…' : 'Save schedule'}</button>
    </form>
  )
}
