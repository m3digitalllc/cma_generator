import type { ReactNode } from 'react'
import { cx } from '../lib/utils'
import type { FaultStatus, ItemStatus, OverallStatus, Severity } from '../lib/types'

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-slate-500">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-300 border-t-brand-700" />
      {label && <p className="text-sm">{label}</p>}
    </div>
  )
}

export function EmptyState({
  icon = '📋',
  title,
  hint,
  action,
}: {
  icon?: string
  title: string
  hint?: string
  action?: ReactNode
}) {
  return (
    <div className="card flex flex-col items-center gap-2 py-10 text-center">
      <div className="text-4xl">{icon}</div>
      <p className="font-semibold text-slate-700">{title}</p>
      {hint && <p className="max-w-xs text-sm text-slate-500">{hint}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

export function Badge({
  children,
  color = 'slate',
}: {
  children: ReactNode
  color?: 'slate' | 'green' | 'amber' | 'red' | 'blue'
}) {
  const map = {
    slate: 'bg-slate-100 text-slate-700 ring-slate-200',
    green: 'bg-green-100 text-green-800 ring-green-200',
    amber: 'bg-amber-100 text-amber-800 ring-amber-200',
    red: 'bg-red-100 text-red-800 ring-red-200',
    blue: 'bg-blue-100 text-blue-800 ring-blue-200',
  }
  return (
    <span
      className={cx(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
        map[color],
      )}
    >
      {children}
    </span>
  )
}

export function OverallStatusBadge({ status }: { status: OverallStatus }) {
  if (status === 'pass') return <Badge color="green">All Good</Badge>
  if (status === 'attention') return <Badge color="amber">Needs Attention</Badge>
  return <Badge color="red">Out of Service</Badge>
}

export function ItemStatusBadge({ status }: { status: ItemStatus }) {
  if (status === 'pass') return <Badge color="green">Pass</Badge>
  if (status === 'fail') return <Badge color="red">Fail</Badge>
  return <Badge color="slate">N/A</Badge>
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  const color =
    severity === 'critical' || severity === 'high'
      ? 'red'
      : severity === 'medium'
        ? 'amber'
        : 'slate'
  return <Badge color={color}>{severity[0].toUpperCase() + severity.slice(1)}</Badge>
}

export function FaultStatusBadge({ status }: { status: FaultStatus }) {
  if (status === 'resolved') return <Badge color="green">Resolved</Badge>
  if (status === 'in_progress') return <Badge color="blue">In Progress</Badge>
  return <Badge color="red">Open</Badge>
}

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}) {
  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-4 shadow-xl safe-bottom sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">{title}</h2>
          <button
            onClick={onClose}
            className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
