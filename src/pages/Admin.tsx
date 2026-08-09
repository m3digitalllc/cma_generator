import { useCallback, useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import type { Profile, Role } from '../lib/types'
import { formatDate } from '../lib/utils'
import { Badge, Spinner } from '../components/ui'

export default function Admin() {
  const { isAdmin, loading: authLoading, profile } = useAuth()
  const [loading, setLoading] = useState(true)
  const [users, setUsers] = useState<Profile[]>([])
  const [savingId, setSavingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .order('role')
      .order('full_name')
    setUsers(data ?? [])
    setLoading(false)
  }, [])

  useEffect(() => {
    if (isAdmin) load()
  }, [isAdmin, load])

  if (authLoading) return <Spinner />
  if (!isAdmin) return <Navigate to="/" replace />

  async function updateUser(id: string, patch: Partial<Pick<Profile, 'role' | 'active'>>) {
    setSavingId(id)
    await supabase.from('profiles').update(patch).eq('id', id)
    await load()
    setSavingId(null)
  }

  if (loading) return <Spinner label="Loading users…" />

  const admins = users.filter((u) => u.role === 'admin').length

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-bold text-slate-900">Admin</h1>

      <section className="card space-y-2 text-sm text-slate-600">
        <p className="font-semibold text-slate-800">Adding people</p>
        <p>
          New crew members sign up on the login screen with their email and
          password. They join as <strong>operators</strong> by default — promote
          them to admin below if they should manage equipment and checklists.
        </p>
        <p className="text-xs text-slate-500">
          Admins can add/edit equipment, checklists, and service schedules.
          Operators can run inspections, log faults, and view history.
        </p>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
          People ({users.length})
        </h2>
        <div className="space-y-2">
          {users.map((u) => {
            const isSelf = u.id === profile?.id
            const lastAdmin = u.role === 'admin' && admins === 1
            return (
              <div key={u.id} className="card">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-slate-800">{u.full_name || 'Unnamed'}</p>
                      {u.role === 'admin' ? (
                        <Badge color="green">Admin</Badge>
                      ) : (
                        <Badge color="slate">Operator</Badge>
                      )}
                      {!u.active && <Badge color="red">Inactive</Badge>}
                      {isSelf && <Badge color="blue">You</Badge>}
                    </div>
                    <p className="text-xs text-slate-400">Joined {formatDate(u.created_at)}</p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  <select
                    className="rounded-md border border-slate-300 px-2 py-1"
                    value={u.role}
                    disabled={savingId === u.id || lastAdmin}
                    onChange={(e) => updateUser(u.id, { role: e.target.value as Role })}
                    title={lastAdmin ? 'At least one admin is required' : undefined}
                  >
                    <option value="operator">Operator</option>
                    <option value="admin">Admin</option>
                  </select>
                  <button
                    className="rounded-md px-2 py-1 font-medium ring-1 ring-inset ring-slate-300 disabled:opacity-50"
                    disabled={savingId === u.id || (u.active && lastAdmin)}
                    onClick={() => updateUser(u.id, { active: !u.active })}
                  >
                    {u.active ? 'Deactivate' : 'Reactivate'}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
