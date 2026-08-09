import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import type {
  Equipment,
  Inspection,
  InspectionItem,
  Profile,
} from '../lib/types'
import { EQUIPMENT_TYPE_EMOJI, meterUnit } from '../lib/types'
import { formatDateTime } from '../lib/utils'
import {
  EmptyState,
  ItemStatusBadge,
  OverallStatusBadge,
  Spinner,
} from '../components/ui'
import { PhotoGallery } from '../components/Photos'

export default function InspectionDetail() {
  const { id } = useParams<{ id: string }>()
  const [loading, setLoading] = useState(true)
  const [inspection, setInspection] = useState<Inspection | null>(null)
  const [equip, setEquip] = useState<Equipment | null>(null)
  const [operator, setOperator] = useState<Profile | null>(null)
  const [items, setItems] = useState<InspectionItem[]>([])
  const [photos, setPhotos] = useState<string[]>([])

  useEffect(() => {
    async function load() {
      if (!id) return
      const { data: insp } = await supabase
        .from('inspections')
        .select('*')
        .eq('id', id)
        .maybeSingle()
      if (!insp) {
        setLoading(false)
        return
      }
      setInspection(insp)
      const [eq, it, att, op] = await Promise.all([
        supabase.from('equipment').select('*').eq('id', insp.equipment_id).maybeSingle(),
        supabase.from('inspection_items').select('*').eq('inspection_id', id).order('sort_order'),
        supabase.from('attachments').select('storage_path').eq('inspection_id', id),
        insp.operator_id
          ? supabase.from('profiles').select('*').eq('id', insp.operator_id).maybeSingle()
          : Promise.resolve({ data: null }),
      ])
      setEquip(eq.data)
      setItems(it.data ?? [])
      setPhotos((att.data ?? []).map((a) => a.storage_path))
      setOperator(op.data as Profile | null)
      setLoading(false)
    }
    load()
  }, [id])

  if (loading) return <Spinner label="Loading…" />
  if (!inspection) return <EmptyState icon="❓" title="Inspection not found" />

  const fails = items.filter((i) => i.status === 'fail')

  return (
    <div className="space-y-5">
      <div className="no-print">
        <Link to="/history" className="text-sm text-brand-700">← History</Link>
      </div>

      <div className="card">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <span className="text-3xl">{equip ? EQUIPMENT_TYPE_EMOJI[equip.type] : '🔧'}</span>
            <div>
              <h1 className="text-lg font-bold text-slate-900">{equip?.name ?? 'Equipment'}</h1>
              <p className="text-xs text-slate-500">{formatDateTime(inspection.performed_at)}</p>
            </div>
          </div>
          <OverallStatusBadge status={inspection.overall_status} />
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
          <div>
            <dt className="text-xs text-slate-400">Operator</dt>
            <dd className="text-slate-700">{operator?.full_name ?? '—'}</dd>
          </div>
          {equip && equip.meter_type !== 'none' && (
            <div>
              <dt className="text-xs text-slate-400">Meter</dt>
              <dd className="text-slate-700">
                {inspection.meter_reading != null
                  ? `${inspection.meter_reading.toLocaleString()} ${meterUnit(equip.meter_type)}`
                  : '—'}
              </dd>
            </div>
          )}
        </dl>
        {inspection.notes && (
          <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{inspection.notes}</p>
        )}
      </div>

      {fails.length > 0 && (
        <div className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {fails.length} item{fails.length > 1 ? 's' : ''} failed this inspection.
        </div>
      )}

      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
          Checklist results
        </h2>
        {items.length === 0 ? (
          <p className="text-sm text-slate-500">No checklist items were recorded.</p>
        ) : (
          <div className="space-y-1.5">
            {items.map((it) => (
              <div key={it.id} className="card py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">{it.label}</p>
                    {it.category && <p className="text-xs text-slate-400">{it.category}</p>}
                  </div>
                  <ItemStatusBadge status={it.status} />
                </div>
                {it.note && <p className="mt-1 text-xs text-slate-600">{it.note}</p>}
              </div>
            ))}
          </div>
        )}
      </section>

      {photos.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Photos</h2>
          <PhotoGallery paths={photos} />
        </section>
      )}

      <button className="btn-secondary w-full no-print" onClick={() => window.print()}>
        🖨 Print / Save as PDF
      </button>
    </div>
  )
}
