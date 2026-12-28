import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { toast } from 'sonner'
import {
  ArrowRight, Bell, Bot, Building2, CalendarDays, CheckCircle2, ClipboardCheck, Cpu, Eye, FileText, HandCoins, Heart, History, Lightbulb, ListTodo, MessageSquare, Plus,
  ShieldCheck, Sparkles, Target, TrendingUp, Users,
} from 'lucide-react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useCurrentUser, useStore } from '@/store/useStore'
import { useScoped } from '@/store/useScoped'
import { Button, buttonVariants } from '@/components/ui/button'
import { Checkbox, Field, Input, Select } from '@/components/ui/form'
import { Avatar, Badge, Card, CardHeader, DemoBadge, EmptyState, PageHeader, Progress, StatCard, StatusBadge } from '@/components/ui/misc'
import { SmartImage } from '@/components/ui/SmartImage'
import { Marketplace } from '@/components/property/Marketplace'
import { PropertyCard } from '@/components/property/PropertyCard'
import { CHART_COLORS } from './Agent'
import { recommend, type Preferences } from '@/lib/ai/recommend'
import { analyzePipeline } from '@/lib/ai/assistant'
import { AMENITIES, CITY_COORDS, formatCompactUSD, formatDate, formatNumber, formatTime, formatUSD, isoDate, priceLabel, timeAgo } from '@/lib/utils'
import { LEAD_STAGES, type Property } from '@/types'

const tooltipStyle = { contentStyle: { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, fontSize: 12, color: 'var(--text)' } }
const greet = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening' }

function Activity({ userId }: { userId: string }) {
  const notes = useStore((s) => s.notifications)
  const mine = notes.filter((n) => n.userId === userId).slice(0, 6)
  return (
    <Card>
      <CardHeader title="Recent activity" action={<Link to="/dashboard/notifications" className="text-xs font-bold text-gold-600 dark:text-gold-300">View all</Link>} />
      <ul>
        {mine.length === 0 && <p className="p-6 text-sm text-muted">No activity yet.</p>}
        {mine.map((n, i) => (
          <motion.li key={n.id} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }} className="flex gap-3 border-b border-line px-5 py-3 last:border-0">
            <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.read ? 'bg-navy-200 dark:bg-navy-700' : 'bg-gold-400'}`} />
            <div className="min-w-0"><p className="text-sm font-semibold">{n.title}</p><p className="truncate text-xs text-muted">{n.body}</p></div>
            <span className="ml-auto shrink-0 text-[11px] text-muted">{timeAgo(n.at)}</span>
          </motion.li>
        ))}
      </ul>
    </Card>
  )
}

/* ================= BUYER ================= */
function BuyerOverview() {
  const user = useCurrentUser()!
  const props = useStore((s) => s.properties)
  const saved = useStore((s) => s.saved[user.id])
  const recentIds = useStore((s) => s.recent[user.id])
  const appts = useStore((s) => s.appointments)
  const offers = useStore((s) => s.offers)
  const prefs = useStore((s) => s.preferences[user.id])
  const leases = useStore((s) => s.leases)
  const rent = useStore((s) => s.rentPayments)
  const lease = leases.find((l) => l.tenantId === user.id && l.status === 'Active')
  const nextRent = lease ? rent.filter((r) => r.leaseId === lease.id && r.status !== 'Paid').sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0] : undefined
  const today = isoDate(new Date())
  const upcoming = appts.filter((a) => a.buyerId === user.id && a.date >= today && ['Requested', 'Confirmed', 'Rescheduled'].includes(a.status)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
  const myOffers = offers.filter((o) => o.buyerId === user.id)
  const live = props.filter((p) => p.status === 'Active')
  const recs = useMemo(() => recommend(live, prefs ?? { budget: 800000, city: 'Any', category: 'Any', beds: 2, baths: 1, amenities: [], listingType: 'sale' }, saved ?? []).slice(0, 3), [live, prefs, saved])
  const recent = (recentIds ?? []).map((id) => props.find((p) => p.id === id)).filter(Boolean).slice(0, 4) as Property[]
  return (
    <>
      <PageHeader eyebrow="Buyer / Tenant dashboard" title={`${greet()}, ${user.name.split(' ')[0]}`} description="Here's what's happening with your home search." actions={<><Link to="/dashboard/ai/search" className={buttonVariants({ variant: 'outline' })}><Sparkles /> AI search</Link><Link to="/dashboard/discover" className={buttonVariants({ variant: 'gold' })}>Discover homes <ArrowRight /></Link></>} />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Saved properties" value={(saved ?? []).length} icon={Heart} />
        <StatCard label="Upcoming viewings" value={upcoming.length} icon={CalendarDays} tone="violet" delay={0.05} />
        <StatCard label="Active offers" value={myOffers.filter((o) => ['Submitted', 'Under Review', 'Countered'].includes(o.status)).length} icon={HandCoins} tone="gold" delay={0.1} delta={myOffers.some((o) => o.status === 'Countered') ? 'Counter-offer awaiting you' : undefined} />
        <StatCard label="Recently viewed" value={(recentIds ?? []).length} icon={History} tone="teal" delay={0.15} />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Recommended for you" description={prefs ? `Based on your preferences: ${prefs.city}, ≤ ${formatCompactUSD(prefs.budget)}, ${prefs.beds}+ beds` : 'Set preferences to personalise'} action={<Link to="/dashboard/recommended" className="text-xs font-bold text-gold-600 dark:text-gold-300">Tune preferences</Link>} />
            <div className="grid gap-4 p-4 md:grid-cols-2 2xl:grid-cols-3">{recs.map((r, i) => <PropertyCard key={r.property.id} property={r.property} match={r.match} index={i} />)}</div>
          </Card>
          <Card>
            <CardHeader title="Offer tracker" action={<Link to="/dashboard/offers" className="text-xs font-bold text-gold-600 dark:text-gold-300">Manage</Link>} />
            <ul>
              {myOffers.length === 0 && <p className="p-6 text-sm text-muted">No offers yet.</p>}
              {myOffers.slice(0, 4).map((o) => { const p = props.find((x) => x.id === o.propertyId); return <li key={o.id} className="flex items-center gap-3 border-b border-line px-5 py-3 last:border-0"><SmartImage src={p?.images[0]} alt="" className="h-10 w-14 rounded-lg" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{p?.title}</p><p className="text-xs text-muted">Offer {formatUSD(o.amount)}{o.counterAmount ? ` · Counter ${formatUSD(o.counterAmount)}` : ''}</p></div><StatusBadge status={o.status} /></li> })}
            </ul>
          </Card>
        </div>
        <div className="space-y-6">
          <Card>
            <CardHeader title="Upcoming viewings" action={<Link to="/dashboard/appointments" className="text-xs font-bold text-gold-600 dark:text-gold-300">All</Link>} />
            <ul className="p-3">
              {upcoming.length === 0 && <p className="p-3 text-sm text-muted">No upcoming viewings.</p>}
              {upcoming.slice(0, 3).map((a) => { const p = props.find((x) => x.id === a.propertyId); return <li key={a.id} className="flex items-center gap-3 rounded-xl p-2 hover:bg-[var(--surface-2)]"><div className="grid w-12 place-items-center rounded-lg bg-navy-900 py-1.5 text-white dark:bg-white/5"><span className="text-[10px] text-gold-300 uppercase">{new Date(a.date + 'T12:00').toLocaleDateString('en-US', { month: 'short' })}</span><span className="font-display text-lg leading-none font-semibold">{new Date(a.date + 'T12:00').getDate()}</span></div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{p?.title}</p><p className="text-xs text-muted">{formatTime(a.time)} · {a.status}</p></div></li> })}
            </ul>
          </Card>
          {lease && (
            <Card className="p-5">
              <div className="flex items-center justify-between"><p className="font-bold">Current lease</p><Link to="/dashboard/my-rental" className="text-xs font-bold text-gold-600 dark:text-gold-300">Manage</Link></div>
              <p className="mt-1 text-sm">{props.find((p) => p.id === lease.propertyId)?.title} · {formatUSD(lease.monthlyRent)}/mo</p>
              <p className="text-xs text-muted">Ends {formatDate(lease.endDate)}</p>
              {nextRent ? <p className={`mt-2 text-sm font-semibold ${nextRent.status === 'Late' ? 'text-red-600' : 'text-amber-600'}`}>{nextRent.period} rent {nextRent.status === 'Late' ? 'is overdue' : `due ${formatDate(nextRent.dueDate)}`}</p> : <p className="mt-2 text-sm font-semibold text-teal-600">Rent is up to date</p>}
            </Card>
          )}
          <Activity userId={user.id} />
          {recent.length > 0 && (
            <Card>
              <CardHeader title="Recently viewed" />
              <ul className="p-3">{recent.map((p) => <li key={p.id}><Link to={`/property/${p.id}`} className="flex items-center gap-3 rounded-xl p-2 hover:bg-[var(--surface-2)]"><SmartImage src={p.images[0]} alt="" className="h-10 w-14 rounded-lg" /><div className="min-w-0"><p className="truncate text-sm font-semibold">{p.title}</p><p className="text-xs text-muted">{priceLabel(p.price, p.listingType)} · {p.city}</p></div></Link></li>)}</ul>
            </Card>
          )}
        </div>
      </div>
    </>
  )
}

/* ================= SELLER ================= */
function SellerOverview() {
  const user = useCurrentUser()!
  const props = useStore((s) => s.properties)
  const offers = useStore((s) => s.offers)
  const inquiries = useStore((s) => s.inquiries)
  const docs = useStore((s) => s.documents)
  const mine = props.filter((p) => p.sellerId === user.id)
  const ids = new Set(mine.map((p) => p.id))
  const myOffers = offers.filter((o) => ids.has(o.propertyId))
  const myInq = inquiries.filter((i) => ids.has(i.propertyId))
  const views = mine.map((p) => ({ name: p.title.split(' ').slice(0, 2).join(' '), views: p.views })).sort((a, b) => b.views - a.views).slice(0, 8)
  const statusData = Object.entries(mine.reduce<Record<string, number>>((a, p) => ((a[p.status] = (a[p.status] ?? 0) + 1), a), {})).map(([name, value]) => ({ name, value }))
  return (
    <>
      <PageHeader eyebrow="Seller dashboard" title={`${greet()}, ${user.name.split(' ')[0]}`} description="Performance of your listings, offers and buyer interest." actions={<Link to="/dashboard/listings/new" className={buttonVariants({ variant: 'gold' })}><Plus /> Add property</Link>} />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Active listings" value={mine.filter((p) => p.status === 'Active').length} icon={Building2} delta={`${mine.length} total`} />
        <StatCard label="Total views" value={formatNumber(mine.reduce((s, p) => s + p.views, 0))} icon={Eye} tone="teal" delay={0.05} />
        <StatCard label="Open offers" value={myOffers.filter((o) => ['Submitted', 'Under Review', 'Countered'].includes(o.status)).length} icon={HandCoins} tone="gold" delay={0.1} />
        <StatCard label="Unanswered inquiries" value={myInq.filter((i) => !i.replied).length} icon={MessageSquare} tone="violet" delay={0.15} />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card><CardHeader title="Views by listing" /><div className="h-72 p-4"><ResponsiveContainer><BarChart data={views}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--muted)' }} axisLine={false} tickLine={false} interval={0} angle={-15} textAnchor="end" height={50} /><YAxis tick={{ fontSize: 11, fill: 'var(--muted)' }} axisLine={false} tickLine={false} /><Tooltip {...tooltipStyle} cursor={{ fill: 'var(--surface-2)' }} /><Bar dataKey="views" radius={[6, 6, 0, 0]}>{views.map((_, i) => <Cell key={i} fill={i === 0 ? '#cfa452' : '#22375a'} />)}</Bar></BarChart></ResponsiveContainer></div></Card>
        <Card><CardHeader title="Listing status" /><div className="flex h-72 items-center p-4"><ResponsiveContainer width="55%"><PieChart><Pie data={statusData} dataKey="value" innerRadius={50} outerRadius={85} paddingAngle={3}>{statusData.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}</Pie><Tooltip {...tooltipStyle} /></PieChart></ResponsiveContainer><ul className="flex-1 space-y-2 text-sm">{statusData.map((s, i) => <li key={s.name} className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} /><span className="flex-1">{s.name}</span><b>{s.value}</b></li>)}</ul></div></Card>
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Latest offers" action={<Link to="/dashboard/offers" className="text-xs font-bold text-gold-600 dark:text-gold-300">Review offers</Link>} />
          <ul>{myOffers.slice(0, 5).map((o) => { const p = props.find((x) => x.id === o.propertyId); return <li key={o.id} className="flex items-center gap-3 border-b border-line px-5 py-3 last:border-0"><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{p?.title}</p><p className="text-xs text-muted">{formatUSD(o.amount)} vs list {formatUSD(p?.price ?? 0)} · {timeAgo(o.createdAt)}</p></div><StatusBadge status={o.status} /></li> })}{myOffers.length === 0 && <p className="p-6 text-sm text-muted">No offers yet.</p>}</ul>
        </Card>
        <Card className="p-5">
          <p className="font-bold">Document integrity</p>
          <p className="text-sm text-muted">{docs.filter((d) => d.ownerId === user.id).length} documents fingerprinted</p>
          <div className="mt-4 space-y-2">{docs.filter((d) => d.ownerId === user.id).slice(0, 4).map((d) => <div key={d.id} className="flex items-center gap-2 text-sm"><FileText className="size-4 text-gold-500" /><span className="flex-1 truncate">{d.name}</span><StatusBadge status={d.status} /></div>)}</div>
          <Link to="/dashboard/verification" className={buttonVariants({ variant: 'outline', size: 'sm', className: 'mt-4 w-full' })}><ShieldCheck /> Verify documents</Link>
        </Card>
      </div>
    </>
  )
}

/* ================= AGENT ================= */
function AgentOverview() {
  const user = useCurrentUser()!
  const leadsAll = useStore((s) => s.leads)
  const fus = useStore((s) => s.followUps)
  const { appointments: appts, managedProperties } = useScoped()
  const props = useStore((s) => s.properties)
  const assigned = managedProperties.filter((p) => p.agentId === user.id && p.status !== 'Sold')
  const leads = leadsAll.filter((l) => l.agentId === user.id)
  const a = analyzePipeline(leads)
  const today = isoDate(new Date())
  const todayFu = fus.filter((f) => f.agentId === user.id && !f.done && f.dueDate <= today)
  const todayAppts = appts.filter((x) => x.date >= today && ['Requested', 'Confirmed', 'Rescheduled'].includes(x.status)).sort((x, y) => (x.date + x.time).localeCompare(y.date + y.time)).slice(0, 4)
  const stageData = LEAD_STAGES.map((s) => ({ stage: s.replace('Property ', ''), count: leads.filter((l) => l.stage === s).length }))
  // leads created in each of the last 8 weeks (real creation dates; the last bar is this week)
  const trend = Array.from({ length: 8 }, (_, i) => {
    const end = new Date(); end.setHours(23, 59, 59, 999); end.setDate(end.getDate() - (7 - i) * 7)
    const start = end.getTime() - 7 * 86400000
    return { w: end.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), leads: leads.filter((l) => { const t = new Date(l.createdAt).getTime(); return t > start && t <= end.getTime() }).length }
  })
  return (
    <>
      <PageHeader eyebrow="Agent / Broker dashboard" title={`${greet()}, ${user.name.split(' ')[0]}`} description="Your pipeline, today's priorities and AI-suggested next actions." actions={<><Link to="/dashboard/pipeline" className={buttonVariants({ variant: 'outline' })}>Open pipeline</Link><Link to="/dashboard/ai/agents/broker" className={buttonVariants({ variant: 'gold' })}><Bot /> Run Broker Agent</Link></>} />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Open leads" value={a.open} icon={Users} delta={`${leads.filter((l) => l.stage === 'New Lead').length} new`} />
        <StatCard label="Pipeline value" value={formatCompactUSD(a.pipelineValue)} icon={TrendingUp} tone="gold" delay={0.05} />
        <StatCard label="Assigned properties" value={assigned.length} icon={Target} tone="teal" delay={0.1} delta={`${a.conv}% lead conversion`} />
        <StatCard label="Closed volume" value={formatCompactUSD(a.closedValue)} icon={CheckCircle2} tone="violet" delay={0.15} />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Card><CardHeader title="Leads by stage" /><div className="h-64 p-4"><ResponsiveContainer><BarChart data={stageData}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} /><XAxis dataKey="stage" tick={{ fontSize: 11, fill: 'var(--muted)' }} axisLine={false} tickLine={false} /><YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--muted)' }} axisLine={false} tickLine={false} /><Tooltip {...tooltipStyle} cursor={{ fill: 'var(--surface-2)' }} /><Bar dataKey="count" radius={[6, 6, 0, 0]}>{stageData.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}</Bar></BarChart></ResponsiveContainer></div></Card>
        <Card>
          <CardHeader title="AI next-best actions" action={<DemoBadge>Broker Agent</DemoBadge>} />
          <ol className="space-y-2 p-4">{a.actions.slice(0, 5).map((x, i) => <li key={i} className="flex gap-3 rounded-xl surface-2 p-3 text-sm"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-navy-900 text-[11px] font-bold text-gold-300">{i + 1}</span>{x}</li>)}</ol>
        </Card>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader title="Due follow-ups" action={<Link to="/dashboard/follow-ups" className="text-xs font-bold text-gold-600 dark:text-gold-300">All</Link>} />
          <ul className="p-3">{todayFu.length === 0 && <p className="p-3 text-sm text-muted">Nothing due.</p>}{todayFu.slice(0, 4).map((f) => <li key={f.id} className="flex items-start gap-2 rounded-lg p-2 text-sm"><ListTodo className="mt-0.5 size-4 text-gold-500" /><div><p className="font-semibold">{f.title}</p><p className="text-xs text-muted">{f.dueDate < today ? 'Overdue' : 'Today'} · {formatTime(f.dueTime)}</p></div></li>)}</ul>
        </Card>
        <Card>
          <CardHeader title="Upcoming viewings" action={<Link to="/dashboard/calendar" className="text-xs font-bold text-gold-600 dark:text-gold-300">Calendar</Link>} />
          <ul className="p-3">{todayAppts.length === 0 && <p className="p-3 text-sm text-muted">No viewings scheduled.</p>}{todayAppts.map((x) => <li key={x.id} className="flex items-center gap-2 rounded-lg p-2 text-sm"><CalendarDays className="size-4 text-violet-500" /><div className="min-w-0 flex-1"><p className="truncate font-semibold">{props.find((p) => p.id === x.propertyId)?.title}</p><p className="text-xs text-muted">{formatDate(x.date)} · {formatTime(x.time)}</p></div><StatusBadge status={x.status} /></li>)}</ul>
        </Card>
        <Card><CardHeader title="New leads trend" /><div className="h-48 p-3"><ResponsiveContainer><AreaChart data={trend}><defs><linearGradient id="lt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#cfa452" stopOpacity={0.4} /><stop offset="1" stopColor="#cfa452" stopOpacity={0} /></linearGradient></defs><XAxis dataKey="w" tick={{ fontSize: 10, fill: 'var(--muted)' }} axisLine={false} tickLine={false} /><Tooltip {...tooltipStyle} /><Area type="monotone" dataKey="leads" stroke="#cfa452" strokeWidth={2} fill="url(#lt)" /></AreaChart></ResponsiveContainer></div></Card>
      </div>
      <Card className="mt-6">
        <CardHeader title="Hottest leads" action={<Link to="/dashboard/leads" className="text-xs font-bold text-gold-600 dark:text-gold-300">All leads</Link>} />
        <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">{a.hot.map((l) => <Link key={l.id} to={`/dashboard/leads/${l.id}`} className="rounded-xl surface-2 p-3 transition hover:ring-2 hover:ring-gold-300"><div className="flex items-center gap-2"><Avatar name={l.name} size={30} /><p className="truncate text-sm font-bold">{l.name}</p></div><p className="mt-2 text-xs text-muted">{l.stage}</p><div className="mt-1 flex items-center gap-2"><Progress value={l.score} className="h-1.5" tone="teal" /><span className="text-xs font-bold">{l.score}</span></div></Link>)}</div>
      </Card>
    </>
  )
}

/* ================= ADMIN ================= */
function AdminOverview() {
  const users = useStore((s) => s.users)
  const props = useStore((s) => s.properties)
  const offers = useStore((s) => s.offers)
  const docs = useStore((s) => s.documents)
  const logs = useStore((s) => s.auditLogs)
  const runs = useStore((s) => s.agentRuns)
  const pending = props.filter((p) => p.status === 'Under Review')
  const roleData = (['buyer', 'seller', 'agent', 'admin'] as const).map((r) => ({ name: r[0].toUpperCase() + r.slice(1), value: users.filter((u) => u.role === r).length }))
  const cityData = Object.entries(props.reduce<Record<string, number>>((a, p) => ((a[p.city] = (a[p.city] ?? 0) + 1), a), {})).map(([city, n]) => ({ city, n })).sort((a, b) => b.n - a.n)
  return (
    <>
      <PageHeader eyebrow="Administrator dashboard" title="Platform overview" description="Users, listings, trust & safety and AI services at a glance." actions={<Link to="/dashboard/approvals" className={buttonVariants({ variant: 'gold' })}><ClipboardCheck /> Review approvals ({pending.length})</Link>} />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Registered users" value={users.length} icon={Users} delta={`${users.filter((u) => !u.active).length} inactive`} />
        <StatCard label="Total listings" value={props.length} icon={Building2} tone="gold" delay={0.05} delta={`${pending.length} pending approval`} />
        <StatCard label="Offers in system" value={offers.length} icon={HandCoins} tone="teal" delay={0.1} />
        <StatCard label="AI agent runs" value={runs.length} icon={Cpu} tone="violet" delay={0.15} />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Card><CardHeader title="Listings by metro" /><div className="h-72 p-4"><ResponsiveContainer><BarChart data={cityData}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} /><XAxis dataKey="city" tick={{ fontSize: 10, fill: 'var(--muted)' }} axisLine={false} tickLine={false} interval={0} angle={-20} textAnchor="end" height={55} /><YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--muted)' }} axisLine={false} tickLine={false} /><Tooltip {...tooltipStyle} cursor={{ fill: 'var(--surface-2)' }} /><Bar dataKey="n" name="Listings" fill="#22375a" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div></Card>
        <Card><CardHeader title="Users by role" /><div className="flex h-72 items-center p-4"><ResponsiveContainer width="55%"><PieChart><Pie data={roleData} dataKey="value" innerRadius={50} outerRadius={85} paddingAngle={3}>{roleData.map((_, i) => <Cell key={i} fill={CHART_COLORS[i]} />)}</Pie><Tooltip {...tooltipStyle} /></PieChart></ResponsiveContainer><ul className="flex-1 space-y-2 text-sm">{roleData.map((s, i) => <li key={s.name} className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: CHART_COLORS[i] }} /><span className="flex-1">{s.name}</span><b>{s.value}</b></li>)}</ul></div></Card>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Recent activity log" action={<Link to="/dashboard/logs" className="text-xs font-bold text-gold-600 dark:text-gold-300">All logs</Link>} />
          <ul>{logs.slice(0, 7).map((l) => <li key={l.id} className="flex items-center gap-3 border-b border-line px-5 py-2.5 text-sm last:border-0"><Badge tone={l.severity === 'critical' ? 'red' : l.severity === 'warning' ? 'amber' : 'neutral'}>{l.category}</Badge><span className="font-semibold">{l.actorName}</span><span className="min-w-0 flex-1 truncate text-muted">{l.action}: {l.target}</span><span className="shrink-0 text-xs text-muted">{timeAgo(l.at)}</span></li>)}</ul>
        </Card>
        <Card className="p-5">
          <p className="font-bold">Trust & integrity</p>
          <div className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between"><span className="text-muted">Documents registered</span><b>{docs.length}</b></div>
            <div className="flex justify-between"><span className="text-muted">Verified</span><b className="text-teal-600">{docs.filter((d) => d.status === 'Verified').length}</b></div>
            <div className="flex justify-between"><span className="text-muted">Changed (alerts)</span><b className="text-red-600">{docs.filter((d) => d.status === 'Changed').length}</b></div>
            <div className="flex justify-between"><span className="text-muted">Warnings in log</span><b>{logs.filter((l) => l.severity !== 'info').length}</b></div>
          </div>
          <Link to="/dashboard/security" className={buttonVariants({ variant: 'outline', size: 'sm', className: 'mt-5 w-full' })}><ShieldCheck /> Security monitoring</Link>
        </Card>
      </div>
    </>
  )
}

export function Overview() {
  const user = useCurrentUser()!
  return user.role === 'buyer' ? <BuyerOverview /> : user.role === 'seller' ? <SellerOverview /> : user.role === 'agent' ? <AgentOverview /> : <AdminOverview />
}

/* ================= BUYER PAGES ================= */
export function Discover() {
  return (
    <div>
      <PageHeader eyebrow="Marketplace" title="Discover properties" description="Search every active listing across 12 US metros, then filter, sort, map, save and compare." actions={<Link to="/dashboard/ai/search" className={buttonVariants({ variant: 'outline' })}><Sparkles /> Try AI search</Link>} />
      <Marketplace compact />
    </div>
  )
}

export function SavedList({ mode }: { mode: 'saved' | 'recent' }) {
  const user = useCurrentUser()!
  const ids = useStore((s) => (mode === 'saved' ? s.saved[user.id] : s.recent[user.id]))
  const props = useStore((s) => s.properties)
  const list = (ids ?? []).map((id) => props.find((p) => p.id === id)).filter(Boolean) as Property[]
  return (
    <div>
      <PageHeader eyebrow={mode === 'saved' ? 'Favorites' : 'History'} title={mode === 'saved' ? 'Saved properties' : 'Recently viewed'} description={mode === 'saved' ? 'Homes you\'ve hearted. Tap the heart again to remove.' : 'Listings you opened most recently.'} />
      {list.length === 0 ? <Card><EmptyState icon={mode === 'saved' ? Heart : History} title={mode === 'saved' ? 'No saved properties yet' : 'Nothing viewed yet'} action={<Link to="/dashboard/discover"><Button>Discover properties</Button></Link>} /></Card> : <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{list.map((p, i) => <PropertyCard key={p.id} property={p} index={i} />)}</div>}
    </div>
  )
}

export function Recommendations() {
  const user = useCurrentUser()!
  const props = useStore((s) => s.properties)
  const saved = useStore((s) => s.saved[user.id])
  const stored = useStore((s) => s.preferences[user.id])
  const setPrefs = useStore((s) => s.setPreferences)
  const leads = useStore((s) => s.leads)
  const myLeads = leads.filter((l) => l.agentId === user.id && l.stage !== 'Closed')
  const [leadId, setLeadId] = useState(myLeads[0]?.id ?? '')
  const lead = myLeads.find((l) => l.id === leadId)
  const [p, setP] = useState<Preferences>(stored ?? { budget: 800000, city: 'Any', category: 'Any', beds: 2, baths: 1, amenities: [], listingType: 'sale' })
  const eff: Preferences = user.role === 'agent' && lead ? { budget: lead.budget, city: lead.preferredCity, category: 'Any', beds: 0, baths: 0, amenities: [], listingType: lead.intent === 'Rent' ? 'rent' : 'sale' } : p
  const live = props.filter((x) => x.status === 'Active')
  const recs = useMemo(() => recommend(live, eff, user.role === 'buyer' ? saved ?? [] : []), [live, eff, saved, user.role])
  const set = (x: Partial<Preferences>) => setP((o) => ({ ...o, ...x }))
  return (
    <div>
      <PageHeader eyebrow="Recommendation engine" title={user.role === 'agent' ? 'AI Recommendations for leads' : 'Recommended properties'} description="Content-based ranking over budget, location, type, rooms, amenities and saved-property affinity. Change the inputs and results re-rank instantly." actions={<DemoBadge>Deterministic demo model</DemoBadge>} />
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <Card className="h-fit p-5 lg:sticky lg:top-24">
          {user.role === 'agent' ? (
            <>
              <Field label="Recommend for lead"><Select value={leadId} onChange={(e) => setLeadId(e.target.value)}>{myLeads.map((l) => <option key={l.id} value={l.id}>{l.name} · {l.preferredCity}</option>)}</Select></Field>
              {lead && <div className="mt-4 space-y-1.5 rounded-xl surface-2 p-3 text-sm"><p><b>Budget:</b> {lead.intent === 'Rent' ? `${formatUSD(lead.budget)}/mo` : formatUSD(lead.budget)}</p><p><b>City:</b> {lead.preferredCity}</p><p><b>Intent:</b> {lead.intent}</p><p><b>Timeline:</b> {lead.timeline}</p></div>}
            </>
          ) : (
            <div className="space-y-4">
              <Field label="Intent"><Select value={p.listingType} onChange={(e) => set({ listingType: e.target.value as 'sale' | 'rent', budget: e.target.value === 'rent' ? 4000 : 800000 })}><option value="sale">Buy</option><option value="rent">Rent</option></Select></Field>
              <Field label={`Budget: ${formatUSD(p.budget)}${p.listingType === 'rent' ? '/mo' : ''}`}><input type="range" className="w-full accent-[#b98c3c]" min={p.listingType === 'rent' ? 1500 : 300000} max={p.listingType === 'rent' ? 8000 : 5000000} step={p.listingType === 'rent' ? 100 : 25000} value={p.budget} onChange={(e) => set({ budget: +e.target.value })} aria-label="Budget" /></Field>
              <Field label="City"><Select value={p.city} onChange={(e) => set({ city: e.target.value })}><option>Any</option>{Object.keys(CITY_COORDS).map((c) => <option key={c}>{c}</option>)}</Select></Field>
              <Field label="Property type"><Select value={p.category} onChange={(e) => set({ category: e.target.value })}><option>Any</option>{['House', 'Condo', 'Townhouse', 'Apartment', 'Villa', 'Loft'].map((c) => <option key={c}>{c}</option>)}</Select></Field>
              <div className="grid grid-cols-2 gap-3"><Field label="Min beds"><Input type="number" min={0} max={8} value={p.beds} onChange={(e) => set({ beds: +e.target.value })} /></Field><Field label="Min baths"><Input type="number" min={0} max={8} value={p.baths} onChange={(e) => set({ baths: +e.target.value })} /></Field></div>
              <div><p className="mb-2 text-[13px] font-semibold">Must-have amenities</p><div className="grid grid-cols-2 gap-2">{AMENITIES.slice(0, 10).map((a) => <Checkbox key={a} id={`am-${a}`} label={<span className="text-xs">{a}</span>} checked={p.amenities.includes(a)} onChange={(v) => set({ amenities: v ? [...p.amenities, a] : p.amenities.filter((x) => x !== a) })} />)}</div></div>
              <Button className="w-full" onClick={() => { setPrefs(p); toast.success('Preferences saved; dashboard recommendations updated') }}>Save preferences</Button>
            </div>
          )}
        </Card>
        <div>
          <p className="mb-3 text-sm text-muted">{recs.filter((r) => r.match >= 50).length} strong matches of {recs.length} candidates</p>
          <div className="space-y-4">
            {recs.slice(0, 8).map((r, i) => (
              <motion.div key={r.property.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                <Card className="flex flex-col gap-4 p-4 sm:flex-row">
                  <Link to={`/property/${r.property.id}`} className="shrink-0"><SmartImage src={r.property.images[0]} alt={r.property.title} className="h-36 w-full rounded-xl sm:w-52" /></Link>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3"><div><Link to={`/property/${r.property.id}`} className="font-bold hover:text-gold-600">{r.property.title}</Link><p className="text-xs text-muted">{r.property.city}, {r.property.state} · {priceLabel(r.property.price, r.property.listingType)} · {r.property.beds} bd / {r.property.baths} ba</p></div><div className="text-right"><p className="font-display text-3xl font-semibold text-teal-600 dark:text-teal-300">{r.match}%</p><p className="text-[10px] font-bold text-muted uppercase">match</p></div></div>
                    <Progress value={r.match} tone="teal" className="mt-2 h-1.5" />
                    <ul className="mt-3 space-y-1 text-sm">{r.reasons.slice(0, 3).map((x) => <li key={x} className="flex gap-2"><Lightbulb className="mt-0.5 size-3.5 shrink-0 text-gold-500" />{x}</li>)}</ul>
                    <div className="mt-2 flex flex-wrap gap-1">{r.matched.map((m) => <Badge key={m} tone="teal">{m}</Badge>)}</div>
                  </div>
                </Card>
              </motion.div>
            ))}
            {recs.length === 0 && <Card><EmptyState title="No candidates" description="Try switching intent or widening your budget." /></Card>}
          </div>
        </div>
      </div>
    </div>
  )
}

export { Bell, FileText }
