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

function SidebarNav({ groups, collapsed, onNavigate }: { groups: NavGroup[]; collapsed?: boolean; onNavigate?: () => void }) {
  const badges = useBadges()
  const { pathname, search } = useLocation()
  return (
    <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4 scrollbar-thin" aria-label="Dashboard">
      {groups.map((g) => (
        <div key={g.label}>
          {!collapsed && <p className="mb-2 px-3 text-[10.5px] font-bold tracking-[0.16em] text-white/40 uppercase">{g.label}</p>}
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
                      'relative flex items-center gap-3 rounded-xl px-3 py-2 text-[13.5px] font-semibold transition-colors',
                      active ? 'text-white' : 'text-white/60 hover:bg-white/5 hover:text-white',
                      collapsed && 'justify-center px-0',
                    )}
                  >
                    {active && <motion.span layoutId={onNavigate ? 'side-m' : 'side'} className="absolute inset-0 rounded-xl bg-white/10 ring-1 ring-white/10" transition={{ type: 'spring', bounce: 0.15, duration: 0.45 }} />}
                    {active && <span className="absolute top-2 bottom-2 left-0 w-[3px] rounded-r bg-gold-400" />}
                    <it.icon className={cn('relative size-[18px] shrink-0', active && 'text-gold-300')} />
                    {!collapsed && <span className="relative flex-1 truncate">{it.label}</span>}
                    {!!badge && !collapsed && <span className="relative rounded-full bg-gold-400 px-1.5 text-[10px] font-bold text-navy-950">{badge}</span>}
                    {!!badge && collapsed && <span className="absolute top-1 right-2 size-2 rounded-full bg-gold-400" />}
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
  // Session guard: re-validate on every navigation and every minute (expiry, deactivation, deleted account)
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
    <div className="flex min-h-screen">
      <aside className={cn('sticky top-0 hidden h-screen shrink-0 flex-col bg-navy-950 transition-[width] duration-300 lg:flex', collapsed ? 'w-[76px]' : 'w-[264px]')}>
        <div className={cn('flex h-[68px] items-center border-b border-white/10 px-5', collapsed && 'justify-center px-0')}>
          {collapsed ? <Link to="/" aria-label="EstateVerse home"><Logo light className="[&>span]:hidden" /></Link> : <Logo light />}
        </div>
        <SidebarNav groups={groups} collapsed={collapsed} />
        <div className="border-t border-white/10 p-3">
          {!collapsed && (
            <div className="mb-2 flex items-center gap-3 rounded-xl bg-white/5 p-2.5">
              <Avatar name={user.name} src={user.avatar} size={34} />
              <div className="min-w-0">
                <p className="truncate text-[13px] font-bold text-white">{user.name}</p>
                <p className="text-[11px] text-gold-300">{user.isBroker ? 'Managing Broker' : ROLE_LABEL[user.role]}</p>
              </div>
            </div>
          )}
          <button onClick={() => setCollapsed((c) => !c)} className="flex w-full items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold text-white/50 hover:bg-white/5 hover:text-white" aria-label="Collapse sidebar">
            <ChevronsLeft className={cn('size-4 transition', collapsed && 'rotate-180')} /> {!collapsed && 'Collapse'}
          </button>
        </div>
      </aside>

      <Sheet open={mobile} onOpenChange={setMobile} title="Menu" side="left">
        <div className="flex h-full flex-col bg-navy-950">
          <SidebarNav groups={groups} onNavigate={() => setMobile(false)} />
        </div>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-[68px] items-center gap-3 border-b border-line bg-[var(--surface)]/85 px-4 backdrop-blur-xl sm:px-6">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobile(true)} aria-label="Open menu"><Menu /></Button>
          <Link to="/properties" className="hidden h-10 max-w-md flex-1 items-center gap-2 rounded-xl border border-line surface-2 px-3.5 text-sm text-muted transition hover:border-gold-300 md:flex">
            <Search className="size-4" /> Search US properties, cities, ZIP codes…
          </Link>
          <div className="ml-auto flex items-center gap-1">
            {user.role === 'admin' && <Button variant="ghost" size="sm" className="hidden sm:inline-flex" onClick={() => setConfirmReset(true)} title="Erase all data">
              <RotateCcw /> Erase data
            </Button>}
            <Link to="/" className="hidden sm:block"><Button variant="ghost" size="icon" aria-label="Public website"><Globe className="size-[18px]" /></Button></Link>
            <ThemeToggle />
            <NotificationBell />
            <UserMenu />
          </div>
        </header>
        <div className="border-b border-dashed border-gold-400/50 bg-gold-50 px-4 py-1.5 text-center text-[11.5px] font-semibold text-gold-700 dark:bg-gold-500/5 dark:text-gold-300 sm:px-6">
          <span className="sm:hidden">Demo · local browser data · AI, ML & blockchain simulated</span>
          <span className="hidden sm:inline">Frontend demonstration · data is stored in this browser (localStorage) · AI, ML & blockchain components are clearly-labelled simulations</span>
        </div>
        <motion.main key={pathname} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28 }} className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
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

/** Route guard driven by the central ROUTE_ACCESS map (config/access.ts). */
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
      <div className="card mx-auto mt-10 max-w-lg p-8 text-center">
        <p className="eyebrow">Broker permission required</p>
        <h2 className="mt-2 text-2xl font-semibold">Only managing brokers can open this page</h2>
        <p className="mt-2 text-sm text-muted">Team management and lead/listing reassignment are limited to agents with broker permissions.</p>
        <Link to="/dashboard" className="mt-5 inline-block"><Button>Back to dashboard</Button></Link>
      </div>
    )
  if (!roles.includes(user.role))
    return (
      <div className="card mx-auto mt-10 max-w-lg p-8 text-center">
        <p className="eyebrow">Access restricted</p>
        <h2 className="mt-2 text-2xl font-semibold">This area isn't available for your role</h2>
        <p className="mt-2 text-sm text-muted">You're signed in as {ROLE_LABEL[user.role]}. This page is limited to: {roles.map((r) => ROLE_LABEL[r]).join(', ')}.</p>
        <Link to="/dashboard" className="mt-5 inline-block"><Button>Back to dashboard</Button></Link>
      </div>
    )
  return <>{children}</>
}
