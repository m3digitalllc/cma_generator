import type { Equipment, ServiceTask } from './types'

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return d.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function daysBetween(a: Date, b: Date): number {
  const ms = a.getTime() - b.getTime()
  return Math.floor(ms / (1000 * 60 * 60 * 24))
}

export interface ServiceDue {
  task: ServiceTask
  /** true when due now or overdue */
  due: boolean
  /** meter units remaining until due (negative = overdue); null when not meter-based */
  meterRemaining: number | null
  /** days remaining until due (negative = overdue); null when not date-based */
  daysRemaining: number | null
  label: string
}

/**
 * Determine whether a service task is due, based on either a meter interval
 * (hours/miles) or a calendar interval (days), whichever comes first.
 */
export function computeServiceDue(task: ServiceTask, equip: Equipment): ServiceDue {
  let meterRemaining: number | null = null
  let daysRemaining: number | null = null

  if (task.interval_hours && task.last_service_meter != null) {
    const dueAt = task.last_service_meter + task.interval_hours
    meterRemaining = dueAt - equip.current_meter
  }
  if (task.interval_days && task.last_service_date) {
    const last = new Date(task.last_service_date)
    const dueDate = new Date(last)
    dueDate.setDate(dueDate.getDate() + task.interval_days)
    daysRemaining = daysBetween(dueDate, new Date())
  }

  const dueByMeter = meterRemaining != null && meterRemaining <= 0
  const dueByDate = daysRemaining != null && daysRemaining <= 0
  const due = dueByMeter || dueByDate

  const bits: string[] = []
  if (meterRemaining != null) {
    const unit = equip.meter_type === 'miles' ? 'mi' : 'hrs'
    bits.push(
      meterRemaining <= 0
        ? `${Math.abs(Math.round(meterRemaining))} ${unit} overdue`
        : `${Math.round(meterRemaining)} ${unit} left`,
    )
  }
  if (daysRemaining != null) {
    bits.push(
      daysRemaining <= 0
        ? `${Math.abs(daysRemaining)} days overdue`
        : `${daysRemaining} days left`,
    )
  }

  return {
    task,
    due,
    meterRemaining,
    daysRemaining,
    label: bits.join(' · ') || 'No interval set',
  }
}

export function downloadCsv(filename: string, rows: (string | number | null)[][]): void {
  const escape = (v: string | number | null) => {
    const s = v == null ? '' : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = rows.map((r) => r.map(escape).join(',')).join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function todayISODate(): string {
  return new Date().toISOString().slice(0, 10)
}
