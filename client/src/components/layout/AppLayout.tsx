import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  BarChart3,
  ChevronDown,
  ClipboardCheck,
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  UserCircle,
  X,
} from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { isDemoMode } from '../../lib/api'
import { cn, fullName } from '../../lib/utils'
import { Avatar } from '../ui/avatar'
import { Logo } from '../ui/logo'
import { ThemeToggle } from '../ui/theme-toggle'
import { NotificationsDropdown } from '../NotificationsDropdown'
import type { UserRole } from '../../types'

interface NavItem {
  label: string
  to: string
  icon: typeof LayoutDashboard
  roles?: UserRole[]
}

const navItems: NavItem[] = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { label: 'Projects', to: '/projects', icon: FolderKanban },
  { label: 'My tasks', to: '/tasks', icon: ListTodo },
  { label: 'Peer review', to: '/peer-evaluations', icon: ClipboardCheck, roles: ['STUDENT'] },
  { label: 'Reports', to: '/reports', icon: BarChart3, roles: ['TEACHER', 'ADMIN'] },
  { label: 'Administration', to: '/admin', icon: Settings, roles: ['ADMIN'] },
]

const roleLabels: Record<UserRole, string> = {
  ADMIN: 'Administrator',
  TEACHER: 'Supervisor',
  STUDENT: 'Student',
}

const pageTitles: Array<[RegExp, string]> = [
  [/^\/dashboard/, 'Dashboard'],
  [/^\/projects\/new/, 'Create project'],
  [/^\/projects\/[^/]+\/tasks/, 'Task board'],
  [/^\/projects\/[^/]+/, 'Project details'],
  [/^\/projects/, 'Projects'],
  [/^\/tasks\/[^/]+/, 'Task details'],
  [/^\/tasks/, 'My tasks'],
  [/^\/peer-evaluations/, 'Peer evaluations'],
  [/^\/reports/, 'Reports'],
  [/^\/admin/, 'Administration'],
  [/^\/profile/, 'Profile & settings'],
]

function titleFor(pathname: string): string {
  return pageTitles.find(([pattern]) => pattern.test(pathname))?.[1] ?? 'ProjectPulse'
}

export function AppLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setMobileOpen(false)
    setMenuOpen(false)
  }, [location.pathname])

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  if (!user) return null

  const visibleItems = navItems.filter((item) => !item.roles || item.roles.includes(user.role))

  const handleLogout = async () => {
    await logout()
    queryClient.clear()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen bg-background print:min-h-0 print:bg-white print:p-0 print:m-0">
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-30 bg-slate-950/40 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside
        className={cn(
          'no-print fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r bg-card transition-transform duration-300 lg:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-16 items-center justify-between border-b px-5">
          <NavLink to="/dashboard" className="flex items-center group">
            <Logo size="md" />
          </NavLink>
          <button
            type="button"
            className="rounded-md p-1 text-muted-foreground hover:bg-muted lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Workspace
          </p>
          {visibleItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/projects' || item.to === '/tasks'}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition',
                  isActive
                    ? 'bg-primary/10 text-primary shadow-[inset_2px_0_0_hsl(var(--primary))]'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )
              }
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </NavLink>
          ))}

          <p className="px-3 pb-1 pt-5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Account
          </p>
          <NavLink
            to="/profile"
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition',
                isActive
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )
            }
          >
            <UserCircle className="h-4 w-4" />
            Profile & settings
          </NavLink>
        </nav>

        <div className="border-t p-3">
          <div className="rounded-xl bg-gradient-to-br from-indigo-500/10 to-violet-500/10 p-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-primary">
              <ShieldCheck className="h-4 w-4" />
              {roleLabels[user.role]}
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
              {isDemoMode()
                ? 'You are exploring seeded demo data.'
                : 'Connected to the live ProjectPulse API.'}
            </p>
          </div>
        </div>
      </aside>

      <div className="lg:pl-64 print:!pl-0 print:!p-0 print:!m-0 print:w-full print:max-w-full">
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b bg-background/90 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-lg font-semibold tracking-tight">{titleFor(location.pathname)}</h1>
              <p className="hidden text-xs text-muted-foreground sm:block">
                {new Date().toLocaleDateString('en-GB', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3">
            <ThemeToggle />
            <NotificationsDropdown />
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((value) => !value)}
                className="flex items-center gap-2 rounded-lg p-1 pr-2 transition hover:bg-muted"
              >
                <Avatar firstName={user.firstName} lastName={user.lastName} />
                <span className="hidden text-left sm:block">
                  <span className="block text-sm font-medium leading-tight">{fullName(user)}</span>
                  <span className="block text-[11px] text-muted-foreground">{roleLabels[user.role]}</span>
                </span>
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              </button>

              {menuOpen ? (
                <div className="absolute right-0 z-40 mt-2 w-56 overflow-hidden rounded-xl border bg-popover shadow-xl animate-fade-in">
                  <div className="border-b px-4 py-3">
                    <p className="text-sm font-medium">{fullName(user)}</p>
                    <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/profile')}
                    className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-muted-foreground transition hover:bg-muted hover:text-foreground"
                  >
                    <UserCircle className="h-4 w-4" />
                    Profile & settings
                  </button>
                  {user.role !== 'STUDENT' ? (
                    <button
                      type="button"
                      onClick={() => navigate('/reports')}
                      className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-muted-foreground transition hover:bg-muted hover:text-foreground"
                    >
                      <GraduationCap className="h-4 w-4" />
                      Reports
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 border-t px-4 py-2.5 text-sm text-destructive transition hover:bg-destructive/5"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1400px] p-4 sm:p-6 lg:p-8 print:!p-0 print:!m-0 print:!max-w-full print:!w-full">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
