import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ChevronsLeft, Globe, Menu, RotateCcw, Search } from 'lucide-react'
import { Logo, NotificationBell, ThemeToggle, UserMenu } from './shared'
import { NAV, ROLE_LABEL, type NavGroup } from '@/config/nav'
import { useCurrentUser, useStore } from '@/store/useStore'
import { useScoped } from '@/store/useScoped'
import { Button } from '@/components/ui/button'
import { ConfirmDialog, Sheet } from '@/components/ui/dialog'
import { Avatar } from '@/components/ui/misc'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import { report } from '@/lib/feedback'
import type { Role } from '@/types'
import { accessForPath, canAccess, ROUTE_ACCESS } from '@/config/access'
import './DashboardLayout.css'

// counts for the small badges in the sidebar
function useBadges() {
  const user = useCurrentUser()
  const notifications = useStore((s) => s.notifications)
  const { offers, properties: props, leads, maintenance: maint, applications: apps, deals, inquiries } = useScoped()
  const messages = useStore((s) => s.messages)
  const threads = useStore((s) => s.threads)
  const docs = useStore((s) => s.documents)
  const users = useStore((s) => s.users)
  return useMemo(() => {
    if (!user) return {}
    const myThreads = new Set(threads.filter((t) => t.participantIds.includes(user.id)).map((t) => t.id))
    return {
      messages: messages.filter((m) => myThreads.has(m.threadId) && !m.readBy.includes(user.id)).length,
      rentals: user.role === 'buyer' ? 0 : maint.filter((m) => m.status === 'Open').length + apps.filter((a) => a.status === 'Submitted').length,
      inquiries: inquiries.filter((i) => !i.replied).length,
      docReview: docs.filter((d) => d.reviewStatus === 'Pending Review').length,
      notifications: notifications.filter((n) => n.userId === user.id && !n.read).length,
      offers:
        user.role === 'buyer'
          ? offers.filter((o) => o.buyerId === user.id && o.status === 'Countered').length
          : offers.filter((o) => o.status === 'Submitted' || o.status === 'Under Review').length,
      approvals: props.filter((p) => p.status === 'Under Review').length,
      leads: leads.filter((l) => l.agentId === user.id && l.stage === 'New Lead').length,
      deals: deals.filter((d) => d.status === 'Under Contract').length,
      agentApprovals: user.role === 'admin' ? users.filter((u) => u.role === 'agent' && u.approval === 'pending').length : 0,
    } as Record<string, number>
  }, [user, notifications, offers, props, leads, messages, threads, maint, apps, docs, deals, users, inquiries])
}

// sidebar links, same one is used on mobile
function SidebarNav({ groups, collapsed, onNavigate }: { groups: NavGroup[]; collapsed?: boolean; onNavigate?: () => void }) {
  const badges = useBadges()
  const { pathname, search } = useLocation()
  return (
    <nav className="sidebar-nav-dashboard-nav" aria-label="Dashboard">
      {groups.map((g) => (
        <div key={g.label}>
          {!collapsed && <p className="sidebar-nav-text">{g.label}</p>}
          <ul className="space-y-0.5">
            {g.items.map((it) => {
              const [path, q] = it.to.split('?')
              const active = q ? pathname === path && search === `?${q}` : pathname === path && (path !== '/dashboard/users' || !search)
              const badge = it.badgeKey ? badges[it.badgeKey] : 0
              return (
                <li key={it.to}>
                  <NavLink
                    to={it.to}
                    onClick={onNavigate}
                    title={collapsed ? it.label : undefined}
                    className={cn(
                      'sidebar-nav-link',
                      active ? 'sidebar-nav-link-on' : 'sidebar-nav-link-off',
                      collapsed && 'sidebar-nav-link-on-2',
                    )}
                  >
                    {active && <motion.span layoutId={onNavigate ? 'side-m' : 'side'} className="sidebar-nav-label" transition={{ type: 'spring', bounce: 0.15, duration: 0.45 }} />}
                    {active && <span className="sidebar-nav-label-2" />}
                    <it.icon className={cn('sidebar-nav-box', active && 'sidebar-nav-box-on')} />
                    {!collapsed && <span className="sidebar-nav-label-3">{it.label}</span>}
                    {!!badge && !collapsed && <span className="sidebar-nav-badge">{badge}</span>}
                    {!!badge && collapsed && <span className="sidebar-nav-dot" />}
                  </NavLink>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}

export function DashboardLayout() {
  const user = useCurrentUser()
  const resetDemo = useStore((s) => s.resetDemo)
  const validateSession = useStore((s) => s.validateSession)
  const touchSession = useStore((s) => s.touchSession)
  const syncRent = useStore((s) => s.syncRentSchedule)
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  // check the session on every page change and every minute
  useEffect(() => {
    const check = () => {
      const r = validateSession()
      if (!r.ok && r.error !== 'Not signed in') { toast.error(r.error); navigate('/login', { replace: true, state: { from: pathname + search } }) }
      else touchSession()
    }
    check()
    const t = setInterval(check, 60_000)
    return () => clearInterval(t)
  }, [pathname, search, validateSession, touchSession, navigate])
  useEffect(() => { syncRent() }, [syncRent])
  const [mobile, setMobile] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  if (!user) return <Navigate to="/login" replace state={{ from: pathname + search }} />
  const groups = NAV[user.role].map((g) => ({ ...g, items: g.items.filter((it) => canAccess(user, accessForPath(it.to))) })).filter((g) => g.items.length)
  return (
    <div className="dashboard-layout-row">
      <aside className={cn('dashboard-layout-sidebar', collapsed ? 'dashboard-layout-sidebar-on' : 'dashboard-layout-sidebar-off')}>
        <div className={cn('dashboard-layout-row-2', collapsed && 'dashboard-layout-row-2-on')}>
          {collapsed ? <Link to="/" aria-label="EstateVerse home"><Logo light className="[&>span]:hidden" /></Link> : <Logo light />}
        </div>
        <SidebarNav groups={groups} collapsed={collapsed} />
        <div className="dashboard-layout-box">
          {!collapsed && (
            <div className="dashboard-layout-row-3">
              <Avatar name={user.name} src={user.avatar} size={34} />
              <div className="min-w-0">
                <p className="dashboard-layout-text">{user.name}</p>
                <p className="dashboard-layout-text-2">{user.isBroker ? 'Managing Broker' : ROLE_LABEL[user.role]}</p>
              </div>
            </div>
          )}
          <button onClick={() => setCollapsed((c) => !c)} className="dashboard-layout-collapse-sidebar-btn" aria-label="Collapse sidebar">
            <ChevronsLeft className={cn('dashboard-layout-chevrons-left-icon', collapsed && 'dashboard-layout-chevrons-left-icon-on')} /> {!collapsed && 'Collapse'}
          </button>
        </div>
      </aside>

      <Sheet open={mobile} onOpenChange={setMobile} title="Menu" side="left">
        <div className="dashboard-layout-stack">
          <SidebarNav groups={groups} onNavigate={() => setMobile(false)} />
        </div>
      </Sheet>

      <div className="dashboard-layout-stack-2">
        <header className="dashboard-layout-header">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobile(true)} aria-label="Open menu"><Menu /></Button>
          <Link to="/properties" className="dashboard-layout-search-us-properties-link">
            <Search className="size-4" /> Search US properties, cities, ZIP codes…
          </Link>
          <div className="dashboard-layout-row-4">
            {user.role === 'admin' && <Button variant="ghost" size="sm" className="hidden sm:inline-flex" onClick={() => setConfirmReset(true)} title="Erase all data">
              <RotateCcw /> Erase data
            </Button>}
            <Link to="/" className="dashboard-layout-link"><Button variant="ghost" size="icon" aria-label="Public website"><Globe className="size-[18px]" /></Button></Link>
            <ThemeToggle />
            <NotificationBell />
            <UserMenu />
          </div>
        </header>
        <div className="dashboard-layout-box-2">
          <span className="sm:hidden">Demo · local browser data · AI, ML & blockchain simulated</span>
          <span className="dashboard-layout-frontend-demonstration-data-label">Frontend demonstration · data is stored in this browser (localStorage) · AI, ML & blockchain components are clearly-labelled simulations</span>
        </div>
        <motion.main key={pathname} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28 }} className="dashboard-layout-main">
          <Outlet />
        </motion.main>
      </div>
      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="Erase all data?"
        description="Deletes every account except the administrator, plus all listings, leads, offers, deals, documents and messages. EstateVerse returns to a fresh installation. This cannot be undone."
        confirmLabel="Erase everything"
        danger
        onConfirm={() => { report(resetDemo(), 'All data erased: fresh installation') }}
      />
    </div>
  )
}

// blocks pages the role cannot open
export function Gate({ path, children }: { path: keyof typeof ROUTE_ACCESS; children: React.ReactNode }) {
  const access = ROUTE_ACCESS[path]
  return <RoleGate roles={access.roles} brokerOnly={access.brokerOnly}>{children}</RoleGate>
}

export function RoleGate({ roles, brokerOnly, children }: { roles: Role[]; brokerOnly?: boolean; children: React.ReactNode }) {
  const user = useCurrentUser()
  const { pathname } = useLocation()
  if (!user) return <Navigate to="/login" replace state={{ from: pathname }} />
  if (brokerOnly && user.role === 'agent' && !user.isBroker)
    return (
      <div className="role-gate-card">
        <p className="eyebrow">Broker permission required</p>
        <h2 className="role-gate-heading">Only managing brokers can open this page</h2>
        <p className="role-gate-note">Team management and lead/listing reassignment are limited to agents with broker permissions.</p>
        <Link to="/dashboard" className="role-gate-link"><Button>Back to dashboard</Button></Link>
      </div>
    )
  if (!roles.includes(user.role))
    return (
      <div className="role-gate-card">
        <p className="eyebrow">Access restricted</p>
        <h2 className="role-gate-heading">This area isn't available for your role</h2>
        <p className="role-gate-note">You're signed in as {ROLE_LABEL[user.role]}. This page is limited to: {roles.map((r) => ROLE_LABEL[r]).join(', ')}.</p>
        <Link to="/dashboard" className="role-gate-link"><Button>Back to dashboard</Button></Link>
      </div>
    )
  return <>{children}</>
}
