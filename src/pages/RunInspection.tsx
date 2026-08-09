import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import type {
  ChecklistItem,
  Equipment,
  ItemStatus,
  OverallStatus,
  Profile,
  Severity,
} from '../lib/types'
import { EQUIPMENT_TYPE_EMOJI, meterUnit, SEVERITY_LABELS } from '../lib/types'
import { cx } from '../lib/utils'
import { EmptyState, Spinner } from '../components/ui'
import { PhotoPicker } from '../components/Photos'

interface ItemState {
  status: ItemStatus
  note: string
  reportFault: boolean
  severity: Severity
  photoPaths: string[]
}

export default function RunInspection() {
  const { equipmentId } = useParams<{ equipmentId: string }>()
  const { session, profile } = useAuth()
  const navigate = useNavigate()
  const userId = session!.user.id

  const [loading, setLoading] = useState(true)
  const [equip, setEquip] = useState<Equipment | null>(null)
  const [items, setItems] = useState<ChecklistItem[]>([])
  const [operators, setOperators] = useState<Profile[]>([])

  const [operatorId, setOperatorId] = useState(userId)
  const [meterReading, setMeterReading] = useState('')
  const [notes, setNotes] = useState('')
  const [generalPhotos, setGeneralPhotos] = useState<string[]>([])
  const [itemState, setItemState] = useState<Record<string, ItemState>>({})
  const [overrideStatus, setOverrideStatus] = useState<OverallStatus | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function load() {
      if (!equipmentId) return
      const [eq, cl, ops] = await Promise.all([
        supabase.from('equipment').select('*').eq('id', equipmentId).maybeSingle(),
        supabase
          .from('checklist_items')
          .select('*')
          .eq('equipment_id', equipmentId)
          .eq('active', true)
          .order('sort_order')
          .order('created_at'),
        supabase.from('profiles').select('*').eq('active', true).order('full_name'),
      ])
      setEquip(eq.data)
      setItems(cl.data ?? [])
      setOperators(ops.data ?? [])
      if (eq.data && eq.data.meter_type !== 'none') {
        setMeterReading(String(eq.data.current_meter))
      }
      const init: Record<string, ItemState> = {}
      for (const it of cl.data ?? []) {
        init[it.id] = { status: 'pass', note: '', reportFault: false, severity: 'medium', photoPaths: [] }
      }
      setItemState(init)
      setLoading(false)
    }
    load()
  }, [equipmentId])

  const failedCount = useMemo(
    () => Object.values(itemState).filter((s) => s.status === 'fail').length,
    [itemState],
  )

  const computedStatus: OverallStatus = failedCount > 0 ? 'attention' : 'pass'
  const overallStatus = overrideStatus ?? computedStatus

  function setItem(id: string, patch: Partial<ItemState>) {
    setItemState((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }))
  }

  // group by category
  const grouped = useMemo(() => {
    const map = new Map<string, ChecklistItem[]>()
    for (const it of items) {
      const key = it.category || 'General'
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(it)
    }
    return Array.from(map.entries())
  }, [items])

  async function submit() {
    if (!equip) return
    setSubmitting(true)
    setError(null)

    // 1. inspection
    const { data: insp, error: insErr } = await supabase
      .from('inspections')
      .insert({
        equipment_id: equip.id,
        operator_id: operatorId,
        created_by: userId,
        meter_reading:
          equip.meter_type !== 'none' && meterReading !== '' ? Number(meterReading) : null,
        overall_status: overallStatus,
        notes: notes.trim() || null,
      })
      .select()
      .single()

    if (insErr || !insp) {
      setError(insErr?.message ?? 'Could not save inspection')
      setSubmitting(false)
      return
    }

    // 2. inspection items
    const itemRows = items.map((it, idx) => ({
      inspection_id: insp.id,
      checklist_item_id: it.id,
      label: it.label,
      category: it.category,
      status: itemState[it.id]?.status ?? 'pass',
      note: itemState[it.id]?.note.trim() || null,
      sort_order: idx,
    }))
    let insertedItems: { id: string; checklist_item_id: string | null }[] = []
    if (itemRows.length > 0) {
      const { data: ii, error: iiErr } = await supabase
        .from('inspection_items')
        .insert(itemRows)
        .select('id, checklist_item_id')
      if (iiErr) {
        setError(iiErr.message)
        setSubmitting(false)
        return
      }
      insertedItems = ii ?? []
    }

    // 3. faults + attachments for flagged failures
    const attachmentRows: Record<string, unknown>[] = []
    for (const it of items) {
      const st = itemState[it.id]
      if (!st) continue
      if (st.status === 'fail' && st.reportFault) {
        const insertedItem = insertedItems.find((x) => x.checklist_item_id === it.id)
        const { data: fault } = await supabase
          .from('faults')
          .insert({
            equipment_id: equip.id,
            inspection_id: insp.id,
            inspection_item_id: insertedItem?.id ?? null,
            reported_by: userId,
            title: it.label,
            description: st.note.trim() || null,
            severity: st.severity,
            status: 'open',
          })
          .select()
          .single()
        for (const path of st.photoPaths) {
          attachmentRows.push({
            storage_path: path,
            fault_id: fault?.id ?? null,
            inspection_id: insp.id,
            equipment_id: equip.id,
            uploaded_by: userId,
          })
        }
      }
    }
    for (const path of generalPhotos) {
      attachmentRows.push({
        storage_path: path,
        inspection_id: insp.id,
        equipment_id: equip.id,
        uploaded_by: userId,
      })
    }
    if (attachmentRows.length > 0) {
      await supabase.from('attachments').insert(attachmentRows)
    }

    setSubmitting(false)
    navigate(`/history/${insp.id}`, { replace: true })
  }

  if (loading) return <Spinner label="Loading checklist…" />
  if (!equip) return <EmptyState icon="❓" title="Equipment not found" />

  return (
    <div className="space-y-5 pb-4">
      <div className="flex items-center gap-3">
        <span className="text-3xl">{EQUIPMENT_TYPE_EMOJI[equip.type]}</span>
        <div>
          <h1 className="text-lg font-bold text-slate-900">{equip.name}</h1>
          <p className="text-xs text-slate-500">Daily inspection</p>
        </div>
      </div>

      {/* Operator + meter */}
      <div className="card space-y-4">
        <div>
          <label className="label">Operator</label>
          <select className="input" value={operatorId} onChange={(e) => setOperatorId(e.target.value)}>
            {operators.map((o) => (
              <option key={o.id} value={o.id}>
                {o.full_name}{o.id === userId ? ' (you)' : ''}
              </option>
            ))}
            {!operators.some((o) => o.id === userId) && profile && (
              <option value={userId}>{profile.full_name} (you)</option>
            )}
          </select>
        </div>
        {equip.meter_type !== 'none' && (
          <div>
            <label className="label">
              Current {equip.meter_type} reading ({meterUnit(equip.meter_type)})
            </label>
            <input
              className="input"
              type="number"
              step="any"
              inputMode="decimal"
              value={meterReading}
              onChange={(e) => setMeterReading(e.target.value)}
            />
          </div>
        )}
      </div>

      {/* Checklist */}
      {items.length === 0 ? (
        <EmptyState
          icon="📝"
          title="No checklist items"
          hint="An admin needs to add checklist items for this equipment. You can still log notes and photos below."
        />
      ) : (
        grouped.map(([category, catItems]) => (
          <section key={category}>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
              {category}
            </h2>
            <div className="space-y-2">
              {catItems.map((it) => {
                const st = itemState[it.id]
                return (
                  <div key={it.id} className="card">
                    <p className="font-medium text-slate-800">{it.label}</p>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {(['pass', 'fail', 'na'] as ItemStatus[]).map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setItem(it.id, { status: s, reportFault: s === 'fail' })}
                          className={cx(
                            'rounded-lg py-2 text-sm font-semibold ring-1 ring-inset transition',
                            st?.status === s
                              ? s === 'pass'
                                ? 'bg-green-600 text-white ring-green-600'
                                : s === 'fail'
                                  ? 'bg-red-600 text-white ring-red-600'
                                  : 'bg-slate-600 text-white ring-slate-600'
                              : 'bg-white text-slate-600 ring-slate-300',
                          )}
                        >
                          {s === 'pass' ? 'Pass' : s === 'fail' ? 'Fail' : 'N/A'}
                        </button>
                      ))}
                    </div>

                    {st?.status === 'fail' && (
                      <div className="mt-3 space-y-3 rounded-lg bg-red-50 p-3">
                        <textarea
                          className="input"
                          rows={2}
                          placeholder="Describe the problem…"
                          value={st.note}
                          onChange={(e) => setItem(it.id, { note: e.target.value })}
                        />
                        <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                          <input
                            type="checkbox"
                            className="h-4 w-4"
                            checked={st.reportFault}
                            onChange={(e) => setItem(it.id, { reportFault: e.target.checked })}
                          />
                          Create a fault to track this
                        </label>
                        {st.reportFault && (
                          <div>
                            <label className="label">Severity</label>
                            <select
                              className="input"
                              value={st.severity}
                              onChange={(e) => setItem(it.id, { severity: e.target.value as Severity })}
                            >
                              {(['low', 'medium', 'high', 'critical'] as Severity[]).map((s) => (
                                <option key={s} value={s}>{SEVERITY_LABELS[s]}</option>
                              ))}
                            </select>
                          </div>
                        )}
                        <div>
                          <p className="label">
                            Photos {it.requires_photo_on_fail && <span className="text-red-600">(required)</span>}
                          </p>
                          <PhotoPicker
                            userId={userId}
                            onChange={(paths) => setItem(it.id, { photoPaths: paths })}
                          />
                        </div>
                      </div>
                    )}

                    {st?.status === 'na' && (
                      <input
                        className="input mt-2"
                        placeholder="Reason (optional)"
                        value={st.note}
                        onChange={(e) => setItem(it.id, { note: e.target.value })}
                      />
                    )}
                  </div>
                )
              })}
            </div>
          </section>
        ))
      )}

      {/* General notes + photos */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Notes & photos
        </h2>
        <div className="card space-y-3">
          <textarea
            className="input"
            rows={3}
            placeholder="Overall notes for this inspection…"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <PhotoPicker userId={userId} onChange={setGeneralPhotos} label="Add photos" />
        </div>
      </section>

      {/* Overall condition */}
      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
          Overall condition
        </h2>
        <div className="grid grid-cols-3 gap-2">
          {(['pass', 'attention', 'fail'] as OverallStatus[]).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setOverrideStatus(s)}
              className={cx(
                'rounded-lg py-3 text-sm font-semibold ring-1 ring-inset',
                overallStatus === s
                  ? s === 'pass'
                    ? 'bg-green-600 text-white ring-green-600'
                    : s === 'attention'
                      ? 'bg-amber-500 text-white ring-amber-500'
                      : 'bg-red-600 text-white ring-red-600'
                  : 'bg-white text-slate-600 ring-slate-300',
              )}
            >
              {s === 'pass' ? 'All Good' : s === 'attention' ? 'Needs Attention' : 'Out of Service'}
            </button>
          ))}
        </div>
        {failedCount > 0 && (
          <p className="mt-2 text-xs text-amber-700">
            {failedCount} item{failedCount > 1 ? 's' : ''} failed.
          </p>
        )}
      </section>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button className="btn-primary w-full py-3 text-base" onClick={submit} disabled={submitting}>
        {submitting ? 'Saving…' : 'Submit Inspection'}
      </button>
    </div>
  )
}
