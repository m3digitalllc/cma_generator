import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import type { Equipment, EquipmentType } from '../lib/types'
import { EQUIPMENT_TYPE_EMOJI, EQUIPMENT_TYPE_LABELS, meterUnit } from '../lib/types'
import { Badge, EmptyState, Modal, Spinner } from '../components/ui'

const TYPE_OPTIONS: EquipmentType[] = [
  'track_loader',
  'attachment',
  'excavator',
  'truck',
  'trailer',
  'other',
]

export default function EquipmentList() {
  const { isAdmin } = useAuth()
  const [loading, setLoading] = useState(true)
  const [equipment, setEquipment] = useState<Equipment[]>([])
  const [showAdd, setShowAdd] = useState(false)

  async function load() {
    const { data } = await supabase
      .from('equipment')
      .select('*')
      .order('active', { ascending: false })
      .order('name')
    setEquipment(data ?? [])
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  if (loading) return <Spinner label="Loading equipment…" />

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-900">Equipment</h1>
        {isAdmin && (
          <button onClick={() => setShowAdd(true)} className="btn-primary">
            ＋ Add
          </button>
        )}
      </div>

      {equipment.length === 0 ? (
        <EmptyState
          icon="🚜"
          title="No equipment yet"
          hint={isAdmin ? 'Add your first machine to get started.' : 'Ask your admin to add equipment.'}
          action={
            isAdmin ? (
              <button onClick={() => setShowAdd(true)} className="btn-primary">
                ＋ Add equipment
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-2">
          {equipment.map((e) => (
            <Link key={e.id} to={`/equipment/${e.id}`} className="card flex items-center gap-3">
              <span className="text-3xl">{EQUIPMENT_TYPE_EMOJI[e.type]}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate font-semibold text-slate-800">{e.name}</p>
                  {!e.active && <Badge color="slate">Inactive</Badge>}
                </div>
                <p className="truncate text-xs text-slate-500">
                  {EQUIPMENT_TYPE_LABELS[e.type]}
                  {e.identifier ? ` · ${e.identifier}` : ''}
                </p>
              </div>
              {e.meter_type !== 'none' && (
                <div className="text-right">
                  <p className="text-sm font-semibold text-slate-700">
                    {e.current_meter.toLocaleString()}
                  </p>
                  <p className="text-[11px] text-slate-400">{meterUnit(e.meter_type)}</p>
                </div>
              )}
            </Link>
          ))}
        </div>
      )}

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Add Equipment">
        <EquipmentForm
          onSaved={() => {
            setShowAdd(false)
            load()
          }}
        />
      </Modal>
    </div>
  )
}

export function EquipmentForm({
  existing,
  onSaved,
}: {
  existing?: Equipment
  onSaved: () => void
}) {
  const [name, setName] = useState(existing?.name ?? '')
  const [type, setType] = useState<EquipmentType>(existing?.type ?? 'track_loader')
  const [make, setMake] = useState(existing?.make ?? '')
  const [model, setModel] = useState(existing?.model ?? '')
  const [year, setYear] = useState(existing?.year?.toString() ?? '')
  const [identifier, setIdentifier] = useState(existing?.identifier ?? '')
  const [meterType, setMeterType] = useState(existing?.meter_type ?? 'hours')
  const [currentMeter, setCurrentMeter] = useState(existing?.current_meter?.toString() ?? '0')
  const [active, setActive] = useState(existing?.active ?? true)
  const [notes, setNotes] = useState(existing?.notes ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    const payload = {
      name: name.trim(),
      type,
      make: make.trim() || null,
      model: model.trim() || null,
      year: year ? Number(year) : null,
      identifier: identifier.trim() || null,
      meter_type: meterType,
      current_meter: Number(currentMeter) || 0,
      active,
      notes: notes.trim() || null,
    }
    const res = existing
      ? await supabase.from('equipment').update(payload).eq('id', existing.id)
      : await supabase.from('equipment').insert(payload)
    setSaving(false)
    if (res.error) setError(res.error.message)
    else onSaved()
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <div>
        <label className="label">Name *</label>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} required placeholder="Cat 299D3 Track Loader" />
      </div>
      <div>
        <label className="label">Type *</label>
        <select className="input" value={type} onChange={(e) => setType(e.target.value as EquipmentType)}>
          {TYPE_OPTIONS.map((t) => (
            <option key={t} value={t}>{EQUIPMENT_TYPE_LABELS[t]}</option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Make</label>
          <input className="input" value={make} onChange={(e) => setMake(e.target.value)} placeholder="Caterpillar" />
        </div>
        <div>
          <label className="label">Model</label>
          <input className="input" value={model} onChange={(e) => setModel(e.target.value)} placeholder="299D3" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Year</label>
          <input className="input" type="number" value={year} onChange={(e) => setYear(e.target.value)} placeholder="2022" />
        </div>
        <div>
          <label className="label">Serial / VIN / Plate</label>
          <input className="input" value={identifier} onChange={(e) => setIdentifier(e.target.value)} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Meter type</label>
          <select className="input" value={meterType} onChange={(e) => setMeterType(e.target.value as Equipment['meter_type'])}>
            <option value="hours">Engine hours</option>
            <option value="miles">Miles</option>
            <option value="none">None</option>
          </select>
        </div>
        <div>
          <label className="label">Current reading</label>
          <input className="input" type="number" step="any" value={currentMeter} onChange={(e) => setCurrentMeter(e.target.value)} disabled={meterType === 'none'} />
        </div>
      </div>
      <div>
        <label className="label">Notes</label>
        <textarea className="input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4" />
        Active (available for inspections)
      </label>

      {error && <p className="text-sm text-red-600">{error}</p>}
      <button type="submit" className="btn-primary w-full" disabled={saving}>
        {saving ? 'Saving…' : existing ? 'Save changes' : 'Add equipment'}
      </button>
    </form>
  )
}
