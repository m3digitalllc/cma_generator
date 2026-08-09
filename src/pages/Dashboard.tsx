import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import type { Equipment, Fault, Inspection, ServiceTask } from '../lib/types'
import { EQUIPMENT_TYPE_EMOJI } from '../lib/types'
import { computeServiceDue, formatDateTime, todayISODate } from '../lib/utils'
import { Badge, EmptyState, FaultStatusBadge, OverallStatusBadge, Spinner } from '../components/ui'

export default function Dashboard() {
  const { profile } = useAuth()
  const [loading, setLoading] = useState(true)
  const [equipment, setEquipment] = useState<Equipment[]>([])
  const [faults, setFaults] = useState<Fault[]>([])
  const [serviceTasks, setServiceTasks] = useState<ServiceTask[]>([])
  const [recent, setRecent] = useState<Inspection[]>([])
  const [inspectedToday, setInspectedToday] = useState<Set<string>>(new Set())

  useEffect(() => {
    async function load() {
      const startOfDay = `${todayISODate()}T00:00:00`
      const [eq, fa, st, re, today] = await Promise.all([
        supabase.from('equipment').select('*').eq('active', true).order('name'),
        supabase
          .from('faults')
          .select('*')
          .in('status', ['open', 'in_progress'])
          .order('created_at', { ascending: false }),
        supabase.from('service_tasks').select('*').eq('active', true),
        supabase
          .from('inspections')
          .select('*')
          .order('performed_at', { ascending: false })
          .limit(5),
        supabase
          .from('inspections')
          .select('equipment_id')
          .gte('performed_at', startOfDay),
      ])
      setEquipment(eq.data ?? [])
      setFaults(fa.data ?? [])
      setServiceTasks(st.data ?? [])
      setRecent(re.data ?? [])
      setInspectedToday(new Set((today.data ?? []).map((r) => r.equipment_id)))
      setLoading(false)
    }
    load()
  }, [])

  if (loading) return <Spinner label="Loading dashboard…" />

  const equipById = new Map(equipment.map((e) => [e.id, e]))
  const dueServices = serviceTasks
    .map((t) => {
      const eq = equipById.get(t.equipment_id)
      return eq ? computeServiceDue(t, eq) : null
    })
    .filter((d): d is NonNullable<typeof d> => !!d && d.due)

  const notInspectedToday = equipment.filter((e) => !inspectedToday.has(e.id))

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm text-slate-500">Welcome back,</p>
        <h1 className="text-xl font-bold text-slate-900">
          {profile?.full_name || 'Operator'}
        </h1>
      </div>

      <Link to="/inspect" className="btn-primary w-full py-3 text-base shadow">
        ＋ Start Daily Inspection
      </Link>

      <div className="grid grid-cols-3 gap-3">
        <StatCard to="/equipment" value={equipment.length} label="Equipment" tone="slate" />
        <StatCard to="/faults" value={faults.length} label="Open Faults" tone={faults.length ? 'red' : 'slate'} />
        <StatCard to="/equipment" value={dueServices.length} label="Service Due" tone={dueServices.length ? 'amber' : 'slate'} />
      </div>

      {notInspectedToday.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Not inspected today
          </h2>
          <div className="space-y-2">
            {notInspectedToday.map((e) => (
              <Link
                key={e.id}
                to={`/inspect/${e.id}`}
                className="card flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{EQUIPMENT_TYPE_EMOJI[e.type]}</span>
                  <span className="font-medium text-slate-800">{e.name}</span>
                </div>
                <Badge color="amber">Inspect →</Badge>
              </Link>
            ))}
          </div>
        </section>
      )}

      {dueServices.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Service due
          </h2>
          <div className="space-y-2">
            {dueServices.map((d) => {
              const eq = equipById.get(d.task.equipment_id)!
              return (
                <Link
                  key={d.task.id}
                  to={`/equipment/${eq.id}`}
                  className="card flex items-center justify-between"
                >
                  <div>
                    <p className="font-medium text-slate-800">{d.task.name}</p>
                    <p className="text-xs text-slate-500">{eq.name}</p>
                  </div>
                  <Badge color="red">{d.label}</Badge>
                </Link>
              )
            })}
          </div>
        </section>
      )}

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Recent inspections
          </h2>
          <Link to="/history" className="text-xs font-medium text-brand-700">
            View all
          </Link>
        </div>
        {recent.length === 0 ? (
          <EmptyState icon="📋" title="No inspections yet" hint="Start your first daily inspection above." />
        ) : (
          <div className="space-y-2">
            {recent.map((i) => {
              const eq = equipById.get(i.equipment_id)
              return (
                <Link
                  key={i.id}
                  to={`/history/${i.id}`}
                  className="card flex items-center justify-between"
                >
                  <div>
                    <p className="font-medium text-slate-800">
                      {eq?.name ?? 'Equipment'}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatDateTime(i.performed_at)}
                    </p>
                  </div>
                  <OverallStatusBadge status={i.overall_status} />
                </Link>
              )
            })}
          </div>
        )}
      </section>

      {faults.length > 0 && (
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Open faults
            </h2>
            <Link to="/faults" className="text-xs font-medium text-brand-700">
              View all
            </Link>
          </div>
          <div className="space-y-2">
            {faults.slice(0, 4).map((f) => {
              const eq = equipById.get(f.equipment_id)
              return (
                <Link key={f.id} to="/faults" className="card flex items-center justify-between">
                  <div>
                    <p className="font-medium text-slate-800">{f.title}</p>
                    <p className="text-xs text-slate-500">{eq?.name}</p>
                  </div>
                  <FaultStatusBadge status={f.status} />
                </Link>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}

function StatCard({
  to,
  value,
  label,
  tone,
}: {
  to: string
  value: number
  label: string
  tone: 'slate' | 'red' | 'amber'
}) {
  const toneMap = {
    slate: 'text-slate-900',
    red: 'text-red-600',
    amber: 'text-amber-600',
  }
  return (
    <Link to={to} className="card flex flex-col items-center py-4">
      <span className={`text-2xl font-bold ${toneMap[tone]}`}>{value}</span>
      <span className="mt-0.5 text-center text-[11px] font-medium text-slate-500">
        {label}
      </span>
    </Link>
  )
}
