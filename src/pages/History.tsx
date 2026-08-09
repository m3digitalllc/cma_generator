import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import type { Equipment, Inspection, Profile } from '../lib/types'
import { downloadCsv, formatDateTime } from '../lib/utils'
import { EmptyState, OverallStatusBadge, Spinner } from '../components/ui'

export default function History() {
  const [loading, setLoading] = useState(true)
  const [inspections, setInspections] = useState<Inspection[]>([])
  const [equipment, setEquipment] = useState<Map<string, Equipment>>(new Map())
  const [operators, setOperators] = useState<Map<string, Profile>>(new Map())
  const [equipFilter, setEquipFilter] = useState('all')

  const load = useCallback(async () => {
    const [ins, eq, ops] = await Promise.all([
      supabase
        .from('inspections')
        .select('*')
        .order('performed_at', { ascending: false })
        .limit(500),
      supabase.from('equipment').select('*').order('name'),
      supabase.from('profiles').select('*'),
    ])
    setInspections(ins.data ?? [])
    setEquipment(new Map((eq.data ?? []).map((e) => [e.id, e])))
    setOperators(new Map((ops.data ?? []).map((o) => [o.id, o])))
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const filtered = useMemo(
    () =>
      equipFilter === 'all'
        ? inspections
        : inspections.filter((i) => i.equipment_id === equipFilter),
    [inspections, equipFilter],
  )

  function exportCsv() {
    const header = [
      'Date',
      'Equipment',
      'Operator',
      'Overall Status',
      'Meter Reading',
      'Notes',
    ]
    const rows = filtered.map((i) => [
      new Date(i.performed_at).toLocaleString(),
      equipment.get(i.equipment_id)?.name ?? '',
      i.operator_id ? operators.get(i.operator_id)?.full_name ?? '' : '',
      i.overall_status,
      i.meter_reading ?? '',
      i.notes ?? '',
    ])
    downloadCsv(`inspections-${new Date().toISOString().slice(0, 10)}.csv`, [header, ...rows])
  }

  if (loading) return <Spinner label="Loading history…" />

  const equipList = Array.from(equipment.values())

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-900">History</h1>
        <button className="btn-secondary" onClick={exportCsv} disabled={filtered.length === 0}>
          ⬇ CSV
        </button>
      </div>

      <select className="input" value={equipFilter} onChange={(e) => setEquipFilter(e.target.value)}>
        <option value="all">All equipment</option>
        {equipList.map((e) => (
          <option key={e.id} value={e.id}>{e.name}</option>
        ))}
      </select>

      {filtered.length === 0 ? (
        <EmptyState icon="📋" title="No inspections found" hint="Completed inspections will appear here." />
      ) : (
        <div className="space-y-2">
          {filtered.map((i) => {
            const eq = equipment.get(i.equipment_id)
            const op = i.operator_id ? operators.get(i.operator_id) : undefined
            return (
              <Link key={i.id} to={`/history/${i.id}`} className="card flex items-center justify-between">
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-800">{eq?.name ?? 'Equipment'}</p>
                  <p className="truncate text-xs text-slate-500">
                    {formatDateTime(i.performed_at)}
                    {op ? ` · ${op.full_name}` : ''}
                  </p>
                </div>
                <OverallStatusBadge status={i.overall_status} />
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
