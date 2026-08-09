import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import type { Equipment, Fault, FaultStatus, Profile, Severity } from '../lib/types'
import { FAULT_STATUS_LABELS, SEVERITY_LABELS } from '../lib/types'
import { formatDate, formatDateTime } from '../lib/utils'
import {
  EmptyState,
  FaultStatusBadge,
  Modal,
  SeverityBadge,
  Spinner,
} from '../components/ui'
import { PhotoGallery } from '../components/Photos'

const FILTERS: { key: 'active' | FaultStatus | 'all'; label: string }[] = [
  { key: 'active', label: 'Active' },
  { key: 'open', label: 'Open' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'resolved', label: 'Resolved' },
  { key: 'all', label: 'All' },
]

export default function FaultsList() {
  const { isAdmin } = useAuth()
  const [loading, setLoading] = useState(true)
  const [faults, setFaults] = useState<Fault[]>([])
  const [equipment, setEquipment] = useState<Map<string, Equipment>>(new Map())
  const [operators, setOperators] = useState<Map<string, Profile>>(new Map())
  const [filter, setFilter] = useState<'active' | FaultStatus | 'all'>('active')
  const [selected, setSelected] = useState<Fault | null>(null)
  const [photos, setPhotos] = useState<string[]>([])

  const load = useCallback(async () => {
    const [fa, eq, ops] = await Promise.all([
      supabase.from('faults').select('*').order('created_at', { ascending: false }),
      supabase.from('equipment').select('*'),
      supabase.from('profiles').select('*'),
    ])
    setFaults(fa.data ?? [])
    setEquipment(new Map((eq.data ?? []).map((e) => [e.id, e])))
    setOperators(new Map((ops.data ?? []).map((o) => [o.id, o])))
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function openFault(f: Fault) {
    setSelected(f)
    const { data } = await supabase
      .from('attachments')
      .select('storage_path')
      .eq('fault_id', f.id)
    setPhotos((data ?? []).map((a) => a.storage_path))
  }

  if (loading) return <Spinner label="Loading faults…" />

  const filtered = faults.filter((f) => {
    if (filter === 'all') return true
    if (filter === 'active') return f.status !== 'resolved'
    return f.status === filter
  })

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-slate-900">Faults & Issues</h1>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium ${
              filter === f.key ? 'bg-brand-700 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-300'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon="✅" title="No faults here" hint="Nothing to show for this filter." />
      ) : (
        <div className="space-y-2">
          {filtered.map((f) => {
            const eq = equipment.get(f.equipment_id)
            return (
              <button
                key={f.id}
                onClick={() => openFault(f)}
                className="card flex w-full items-start justify-between gap-2 text-left"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-800">{f.title}</p>
                  <p className="truncate text-xs text-slate-500">
                    {eq?.name ?? 'Equipment'} · {formatDate(f.created_at)}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <FaultStatusBadge status={f.status} />
                  <SeverityBadge severity={f.severity} />
                </div>
              </button>
            )
          })}
        </div>
      )}

      <Modal open={!!selected} onClose={() => setSelected(null)} title="Fault Details">
        {selected && (
          <FaultDetail
            fault={selected}
            equipment={equipment.get(selected.equipment_id)}
            reporter={selected.reported_by ? operators.get(selected.reported_by) : undefined}
            photos={photos}
            canDelete={isAdmin}
            onChanged={() => {
              setSelected(null)
              load()
            }}
          />
        )}
      </Modal>
    </div>
  )
}

function FaultDetail({
  fault,
  equipment,
  reporter,
  photos,
  canDelete,
  onChanged,
}: {
  fault: Fault
  equipment?: Equipment
  reporter?: Profile
  photos: string[]
  canDelete: boolean
  onChanged: () => void
}) {
  const [status, setStatus] = useState<FaultStatus>(fault.status)
  const [severity, setSeverity] = useState<Severity>(fault.severity)
  const [resolution, setResolution] = useState(fault.resolution_notes ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save() {
    setSaving(true)
    setError(null)
    const res = await supabase
      .from('faults')
      .update({
        status,
        severity,
        resolution_notes: resolution.trim() || null,
        resolved_at:
          status === 'resolved'
            ? fault.resolved_at ?? new Date().toISOString()
            : null,
      })
      .eq('id', fault.id)
    setSaving(false)
    if (res.error) setError(res.error.message)
    else onChanged()
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-base font-bold text-slate-900">{fault.title}</h3>
        <p className="text-xs text-slate-500">
          {equipment?.name} · reported {formatDateTime(fault.created_at)}
          {reporter ? ` by ${reporter.full_name}` : ''}
        </p>
      </div>

      {fault.description && (
        <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{fault.description}</p>
      )}

      {photos.length > 0 && <PhotoGallery paths={photos} />}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Status</label>
          <select className="input" value={status} onChange={(e) => setStatus(e.target.value as FaultStatus)}>
            {(['open', 'in_progress', 'resolved'] as FaultStatus[]).map((s) => (
              <option key={s} value={s}>{FAULT_STATUS_LABELS[s]}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Severity</label>
          <select className="input" value={severity} onChange={(e) => setSeverity(e.target.value as Severity)}>
            {(['low', 'medium', 'high', 'critical'] as Severity[]).map((s) => (
              <option key={s} value={s}>{SEVERITY_LABELS[s]}</option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="label">Resolution notes</label>
        <textarea className="input" rows={3} value={resolution} onChange={(e) => setResolution(e.target.value)} placeholder="What was done to fix it…" />
      </div>

      {fault.resolved_at && (
        <p className="text-xs text-slate-500">Resolved {formatDate(fault.resolved_at)}</p>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex gap-2">
        <button className="btn-primary flex-1" onClick={save} disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>
        {canDelete && (
          <button
            className="btn-danger"
            onClick={async () => {
              if (!confirm('Delete this fault?')) return
              await supabase.from('faults').delete().eq('id', fault.id)
              onChanged()
            }}
          >
            Delete
          </button>
        )}
      </div>
    </div>
  )
}
