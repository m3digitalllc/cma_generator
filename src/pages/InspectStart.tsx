import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import type { Equipment } from '../lib/types'
import { EQUIPMENT_TYPE_EMOJI, EQUIPMENT_TYPE_LABELS } from '../lib/types'
import { EmptyState, Spinner } from '../components/ui'

export default function InspectStart() {
  const [loading, setLoading] = useState(true)
  const [equipment, setEquipment] = useState<Equipment[]>([])

  useEffect(() => {
    supabase
      .from('equipment')
      .select('*')
      .eq('active', true)
      .order('name')
      .then(({ data }) => {
        setEquipment(data ?? [])
        setLoading(false)
      })
  }, [])

  if (loading) return <Spinner label="Loading equipment…" />

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-slate-900">Start Inspection</h1>
      <p className="text-sm text-slate-500">Choose the equipment you are inspecting.</p>

      {equipment.length === 0 ? (
        <EmptyState icon="🚜" title="No active equipment" hint="Add equipment before running an inspection." />
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {equipment.map((e) => (
            <Link
              key={e.id}
              to={`/inspect/${e.id}`}
              className="card flex flex-col items-center gap-2 py-6 text-center active:scale-[0.98]"
            >
              <span className="text-4xl">{EQUIPMENT_TYPE_EMOJI[e.type]}</span>
              <span className="font-semibold text-slate-800">{e.name}</span>
              <span className="text-xs text-slate-500">{EQUIPMENT_TYPE_LABELS[e.type]}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
