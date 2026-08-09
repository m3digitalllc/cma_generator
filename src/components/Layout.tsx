import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { cx } from '../lib/utils'

const navItems = [
  { to: '/', label: 'Home', end: true, icon: HomeIcon },
  { to: '/equipment', label: 'Equipment', icon: TruckIcon },
  { to: '/inspect', label: 'Inspect', icon: ClipboardIcon, primary: true },
  { to: '/faults', label: 'Faults', icon: WrenchIcon },
  { to: '/history', label: 'History', icon: ClockIcon },
]

export default function Layout() {
  const { profile, isAdmin, signOut } = useAuth()
  const navigate = useNavigate()

  return (
    <div className="mx-auto flex min-h-full max-w-3xl flex-col bg-slate-100">
      <header className="safe-top sticky top-0 z-30 border-b border-slate-200 bg-brand-800 text-white no-print">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <img src="/icon.svg" alt="" className="h-8 w-8 rounded-md" />
            <div className="leading-tight">
              <p className="text-sm font-bold">NC Land Ops</p>
              <p className="text-[11px] text-brand-200">Maintenance Log</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {isAdmin && (
              <NavLink
                to="/admin"
                className="rounded-md px-2 py-1 text-xs font-medium text-brand-100 ring-1 ring-inset ring-brand-600 hover:bg-brand-700"
              >
                Admin
              </NavLink>
            )}
            <div className="text-right leading-tight">
              <p className="max-w-[8rem] truncate text-xs font-medium">
                {profile?.full_name}
              </p>
              <button
                onClick={async () => {
                  await signOut()
                  navigate('/login')
                }}
                className="text-[11px] text-brand-200 underline"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 py-4 pb-28">
        <Outlet />
      </main>

      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white no-print">
        <div className="mx-auto flex max-w-3xl items-stretch justify-around">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cx(
                  'flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium',
                  item.primary && 'relative',
                  isActive ? 'text-brand-700' : 'text-slate-500',
                )
              }
            >
              {({ isActive }) =>
                item.primary ? (
                  <>
                    <span className="-mt-6 flex h-12 w-12 items-center justify-center rounded-full bg-brand-700 text-white shadow-lg ring-4 ring-slate-100">
                      <item.icon className="h-6 w-6" />
                    </span>
                    <span className={cx('mt-0.5', isActive && 'text-brand-700')}>
                      {item.label}
                    </span>
                  </>
                ) : (
                  <>
                    <item.icon className="h-6 w-6" />
                    <span>{item.label}</span>
                  </>
                )
              }
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}

/* ---- icons (inline, no dependency) ---- */
type IconProps = { className?: string }
function HomeIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M3 10.5 12 3l9 7.5M5 9.5V21h14V9.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
function TruckIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M3 6h11v9H3zM14 9h4l3 3v3h-7z" strokeLinejoin="round" />
      <circle cx="7" cy="18" r="1.8" /><circle cx="17.5" cy="18" r="1.8" />
    </svg>
  )
}
function ClipboardIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="6" y="4" width="12" height="17" rx="2" />
      <path d="M9 4h6v3H9zM9 12l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
function WrenchIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M15 7a4 4 0 0 0-5.3 4.7L4 17.4 6.6 20l5.7-5.7A4 4 0 0 0 17 9l-2.3 2.3-2-2z" strokeLinejoin="round" />
    </svg>
  )
}
function ClockIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4l3 2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
