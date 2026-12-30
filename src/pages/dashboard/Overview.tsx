import { useMemo, useState, type CSSProperties } from 'react'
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
import { AMENITIES, CITY_COORDS, formatCompactUSD, formatDate, formatNumber, formatTime, formatUSD, isoDate, plural, priceLabel, timeAgo } from '@/lib/utils'
import { LEAD_STAGES, type Property } from '@/types'
import './charts.css'
import './Overview.css'

// styles are in charts.css
const tooltipStyle = { wrapperClassName: 'chart-tooltip' }
// greeting changes with time of day
const greet = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening' }

function Activity({ userId }: { userId: string }) {
  const notes = useStore((s) => s.notifications)
  const mine = notes.filter((n) => n.userId === userId).slice(0, 6)
  return (
    <Card>
      <CardHeader title="Recent activity" action={<Link to="/dashboard/notifications" className="overview-link">View all</Link>} />
      <ul>
        {mine.length === 0 && <p className="overview-note">No activity yet.</p>}
        {mine.map((n, i) => (
          <motion.li key={n.id} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }} className="activity-item">
            <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.read ? 'bg-navy-200 dark:bg-navy-700' : 'bg-gold-400'}`} />
            <div className="min-w-0"><p className="activity-text">{n.title}</p><p className="activity-note">{n.body}</p></div>
            <span className="activity-label">{timeAgo(n.at)}</span>
          </motion.li>
        ))}
      </ul>
    </Card>
  )
}

// buyer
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
      <div className="overview-grid">
        <StatCard label="Saved properties" value={(saved ?? []).length} icon={Heart} />
        <StatCard label="Upcoming viewings" value={upcoming.length} icon={CalendarDays} tone="violet" delay={0.05} />
        <StatCard label="Active offers" value={myOffers.filter((o) => ['Submitted', 'Under Review', 'Countered'].includes(o.status)).length} icon={HandCoins} tone="gold" delay={0.1} delta={myOffers.some((o) => o.status === 'Countered') ? 'Counter-offer awaiting you' : undefined} />
        <StatCard label="Recently viewed" value={(recentIds ?? []).length} icon={History} tone="teal" delay={0.15} />
      </div>
      <div className="overview-grid-2">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Recommended for you" description={prefs ? `Based on your preferences: ${prefs.city}, ≤ ${formatCompactUSD(prefs.budget)}, ${prefs.beds}+ beds` : 'Set preferences to personalise'} action={<Link to="/dashboard/recommended" className="overview-link">Tune preferences</Link>} />
            <div className="buyer-overview-grid">{recs.map((r, i) => <PropertyCard key={r.property.id} property={r.property} match={r.match} index={i} />)}</div>
          </Card>
          <Card>
            <CardHeader title="Offer tracker" action={<Link to="/dashboard/offers" className="overview-link">Manage</Link>} />
            <ul>
              {myOffers.length === 0 && <p className="overview-note">No offers yet.</p>}
              {myOffers.slice(0, 4).map((o) => { const p = props.find((x) => x.id === o.propertyId); return <li key={o.id} className="overview-item"><SmartImage src={p?.images[0]} alt="" className="buyer-overview-image" /><div className="overview-box"><p className="overview-text">{p?.title}</p><p className="overview-note-2">Offer {formatUSD(o.amount)}{o.counterAmount ? ` · Counter ${formatUSD(o.counterAmount)}` : ''}</p></div><StatusBadge status={o.status} /></li> })}
            </ul>
          </Card>
        </div>
        <div className="space-y-6">
          <Card>
            <CardHeader title="Upcoming viewings" action={<Link to="/dashboard/appointments" className="overview-link">All</Link>} />
            <ul className="p-3">
              {upcoming.length === 0 && <p className="overview-note-3">No upcoming viewings.</p>}
              {upcoming.slice(0, 3).map((a) => { const p = props.find((x) => x.id === a.propertyId); return <li key={a.id} className="buyer-overview-item"><div className="buyer-overview-icon-box"><span className="buyer-overview-label">{new Date(a.date + 'T12:00').toLocaleDateString('en-US', { month: 'short' })}</span><span className="font-display buyer-overview-label-2">{new Date(a.date + 'T12:00').getDate()}</span></div><div className="overview-box"><p className="overview-text">{p?.title}</p><p className="overview-note-2">{formatTime(a.time)} · {a.status}</p></div></li> })}
            </ul>
          </Card>
          {lease && (
            <Card className="p-5">
              <div className="buyer-overview-current-lease-row"><p className="font-bold">Current lease</p><Link to="/dashboard/my-rental" className="overview-link">Manage</Link></div>
              <p className="buyer-overview-mo-text">{props.find((p) => p.id === lease.propertyId)?.title} · {formatUSD(lease.monthlyRent)}/mo</p>
              <p className="overview-note-2">Ends {formatDate(lease.endDate)}</p>
              {nextRent ? <p className={`mt-2 text-sm font-semibold ${nextRent.status === 'Late' ? 'text-red-600' : 'text-amber-600'}`}>{nextRent.period} rent {nextRent.status === 'Late' ? 'is overdue' : `due ${formatDate(nextRent.dueDate)}`}</p> : <p className="buyer-overview-rent-up-date-text">Rent is up to date</p>}
            </Card>
          )}
          <Activity userId={user.id} />
          {recent.length > 0 && (
            <Card>
              <CardHeader title="Recently viewed" />
              <ul className="p-3">{recent.map((p) => <li key={p.id}><Link to={`/property/${p.id}`} className="buyer-overview-item"><SmartImage src={p.images[0]} alt="" className="buyer-overview-image" /><div className="min-w-0"><p className="overview-text">{p.title}</p><p className="overview-note-2">{priceLabel(p.price, p.listingType)} · {p.city}</p></div></Link></li>)}</ul>
            </Card>
          )}
        </div>
      </div>
    </>
  )
}

// seller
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
      <div className="overview-grid">
        <StatCard label="Active listings" value={mine.filter((p) => p.status === 'Active').length} icon={Building2} delta={`${mine.length} total`} />
        <StatCard label="Total views" value={formatNumber(mine.reduce((s, p) => s + p.views, 0))} icon={Eye} tone="teal" delay={0.05} />
        <StatCard label="Open offers" value={myOffers.filter((o) => ['Submitted', 'Under Review', 'Countered'].includes(o.status)).length} icon={HandCoins} tone="gold" delay={0.1} />
        <StatCard label="Unanswered inquiries" value={myInq.filter((i) => !i.replied).length} icon={MessageSquare} tone="violet" delay={0.15} />
      </div>
      <div className="overview-grid-2">
        <Card><CardHeader title="Views by listing" /><div className="overview-box-2"><ResponsiveContainer><BarChart data={views}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--muted)' }} axisLine={false} tickLine={false} interval={0} angle={-15} textAnchor="end" height={50} /><YAxis tick={{ fontSize: 11, fill: 'var(--muted)' }} axisLine={false} tickLine={false} /><Tooltip {...tooltipStyle} cursor={{ fill: 'var(--surface-2)' }} /><Bar dataKey="views" radius={[6, 6, 0, 0]}>{views.map((_, i) => <Cell key={i} fill={i === 0 ? '#cfa452' : '#22375a'} />)}</Bar></BarChart></ResponsiveContainer></div></Card>
        <Card><CardHeader title="Listing status" /><div className="overview-row"><ResponsiveContainer width="55%"><PieChart><Pie data={statusData} dataKey="value" innerRadius={50} outerRadius={85} paddingAngle={3}>{statusData.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}</Pie><Tooltip {...tooltipStyle} /></PieChart></ResponsiveContainer><ul className="overview-list">{statusData.map((s, i) => <li key={s.name} className="overview-item-2"><span className="chart-dot overview-label" style={{ '--dot-color': CHART_COLORS[i % CHART_COLORS.length] } as CSSProperties} /><span className="flex-1">{s.name}</span><b>{s.value}</b></li>)}</ul></div></Card>
      </div>
      <div className="seller-overview-document-integrity-grid">
        <Card className="xl:col-span-2">
          <CardHeader title="Latest offers" action={<Link to="/dashboard/offers" className="overview-link">Review offers</Link>} />
          <ul>{myOffers.slice(0, 5).map((o) => { const p = props.find((x) => x.id === o.propertyId); return <li key={o.id} className="overview-item"><div className="overview-box"><p className="overview-text">{p?.title}</p><p className="overview-note-2">{formatUSD(o.amount)} vs list {formatUSD(p?.price ?? 0)} · {timeAgo(o.createdAt)}</p></div><StatusBadge status={o.status} /></li> })}{myOffers.length === 0 && <p className="overview-note">No offers yet.</p>}</ul>
        </Card>
        <Card className="p-5">
          <p className="font-bold">Document integrity</p>
          <p className="seller-overview-documents-fingerprinted-note">{docs.filter((d) => d.ownerId === user.id).length} documents fingerprinted</p>
          <div className="seller-overview-box">{docs.filter((d) => d.ownerId === user.id).slice(0, 4).map((d) => <div key={d.id} className="seller-overview-row"><FileText className="seller-overview-file-text-icon" /><span className="seller-overview-label">{d.name}</span><StatusBadge status={d.status} /></div>)}</div>
          <Link to="/dashboard/verification" className={buttonVariants({ variant: 'outline', size: 'sm', className: 'mt-4 w-full' })}><ShieldCheck /> Verify documents</Link>
        </Card>
      </div>
    </>
  )
}

// agent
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
  // new leads per week, last 8 weeks
  const trend = Array.from({ length: 8 }, (_, i) => {
    const end = new Date(); end.setHours(23, 59, 59, 999); end.setDate(end.getDate() - (7 - i) * 7)
    const start = end.getTime() - 7 * 86400000
    return { w: end.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), leads: leads.filter((l) => { const t = new Date(l.createdAt).getTime(); return t > start && t <= end.getTime() }).length }
  })
  return (
    <>
      <PageHeader eyebrow="Agent / Broker dashboard" title={`${greet()}, ${user.name.split(' ')[0]}`} description="Your pipeline, today's priorities and AI-suggested next actions." actions={<><Link to="/dashboard/pipeline" className={buttonVariants({ variant: 'outline' })}>Open pipeline</Link><Link to="/dashboard/ai/agents/broker" className={buttonVariants({ variant: 'gold' })}><Bot /> Run Broker Agent</Link></>} />
      <div className="overview-grid">
        <StatCard label="Open leads" value={a.open} icon={Users} delta={`${leads.filter((l) => l.stage === 'New Lead').length} new`} />
        <StatCard label="Pipeline value" value={formatCompactUSD(a.pipelineValue)} icon={TrendingUp} tone="gold" delay={0.05} />
        <StatCard label="Assigned properties" value={assigned.length} icon={Target} tone="teal" delay={0.1} delta={`${a.conv}% lead conversion`} />
        <StatCard label="Closed volume" value={formatCompactUSD(a.closedValue)} icon={CheckCircle2} tone="violet" delay={0.15} />
      </div>
      <div className="overview-grid-3">
        <Card><CardHeader title="Leads by stage" /><div className="agent-overview-box"><ResponsiveContainer><BarChart data={stageData}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} /><XAxis dataKey="stage" tick={{ fontSize: 11, fill: 'var(--muted)' }} axisLine={false} tickLine={false} /><YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--muted)' }} axisLine={false} tickLine={false} /><Tooltip {...tooltipStyle} cursor={{ fill: 'var(--surface-2)' }} /><Bar dataKey="count" radius={[6, 6, 0, 0]}>{stageData.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}</Bar></BarChart></ResponsiveContainer></div></Card>
        <Card>
          <CardHeader title="AI next-best actions" action={<DemoBadge>Broker Agent</DemoBadge>} />
          <ol className="agent-overview-list">{a.actions.slice(0, 5).map((x, i) => <li key={i} className="agent-overview-item"><span className="agent-overview-badge">{i + 1}</span>{x}</li>)}</ol>
        </Card>
      </div>
      <div className="overview-grid-4">
        <Card>
          <CardHeader title="Due follow-ups" action={<Link to="/dashboard/follow-ups" className="overview-link">All</Link>} />
          <ul className="p-3">{todayFu.length === 0 && <p className="overview-note-3">Nothing due.</p>}{todayFu.slice(0, 4).map((f) => <li key={f.id} className="agent-overview-item-2"><ListTodo className="agent-overview-list-todo-icon" /><div><p className="font-semibold">{f.title}</p><p className="overview-note-2">{f.dueDate < today ? 'Overdue' : 'Today'} · {formatTime(f.dueTime)}</p></div></li>)}</ul>
        </Card>
        <Card>
          <CardHeader title="Upcoming viewings" action={<Link to="/dashboard/calendar" className="overview-link">Calendar</Link>} />
          <ul className="p-3">{todayAppts.length === 0 && <p className="overview-note-3">No viewings scheduled.</p>}{todayAppts.map((x) => <li key={x.id} className="agent-overview-item-3"><CalendarDays className="agent-overview-calendar-days-icon" /><div className="overview-box"><p className="agent-overview-text">{props.find((p) => p.id === x.propertyId)?.title}</p><p className="overview-note-2">{formatDate(x.date)} · {formatTime(x.time)}</p></div><StatusBadge status={x.status} /></li>)}</ul>
        </Card>
        <Card><CardHeader title="New leads trend" /><div className="agent-overview-box-2"><ResponsiveContainer><AreaChart data={trend}><defs><linearGradient id="lt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#cfa452" stopOpacity={0.4} /><stop offset="1" stopColor="#cfa452" stopOpacity={0} /></linearGradient></defs><XAxis dataKey="w" tick={{ fontSize: 10, fill: 'var(--muted)' }} axisLine={false} tickLine={false} /><Tooltip {...tooltipStyle} /><Area type="monotone" dataKey="leads" stroke="#cfa452" strokeWidth={2} fill="url(#lt)" /></AreaChart></ResponsiveContainer></div></Card>
      </div>
      <Card className="mt-6">
        <CardHeader title="Hottest leads" action={<Link to="/dashboard/leads" className="overview-link">All leads</Link>} />
        <div className="agent-overview-grid">{a.hot.map((l) => <Link key={l.id} to={`/dashboard/leads/${l.id}`} className="agent-overview-link"><div className="overview-item-2"><Avatar name={l.name} size={30} /><p className="agent-overview-text-2">{l.name}</p></div><p className="agent-overview-note">{l.stage}</p><div className="agent-overview-row"><Progress value={l.score} className="h-1.5" tone="teal" /><span className="agent-overview-label">{l.score}</span></div></Link>)}</div>
      </Card>
    </>
  )
}

// admin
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
      {props.length === 0 && (
        <Card className="mb-6 flex flex-wrap items-center justify-between gap-3 p-5">
          <p className="text-sm"><b>No listings yet.</b> Add 18 sample homes in one step. You need one seller and one verified agent first.</p>
          <Link to="/dashboard/config" className={buttonVariants({ variant: 'outline', size: 'sm' })}>Add sample listings</Link>
        </Card>
      )}
      <div className="overview-grid">
        <StatCard label="Registered users" value={users.length} icon={Users} delta={`${users.filter((u) => !u.active).length} inactive`} />
        <StatCard label="Total listings" value={props.length} icon={Building2} tone="gold" delay={0.05} delta={`${pending.length} pending approval`} />
        <StatCard label="Offers in system" value={offers.length} icon={HandCoins} tone="teal" delay={0.1} />
        <StatCard label="AI agent runs" value={runs.length} icon={Cpu} tone="violet" delay={0.15} />
      </div>
      <div className="overview-grid-3">
        <Card><CardHeader title="Listings by metro" /><div className="overview-box-2"><ResponsiveContainer><BarChart data={cityData}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} /><XAxis dataKey="city" tick={{ fontSize: 10, fill: 'var(--muted)' }} axisLine={false} tickLine={false} interval={0} angle={-20} textAnchor="end" height={55} /><YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--muted)' }} axisLine={false} tickLine={false} /><Tooltip {...tooltipStyle} cursor={{ fill: 'var(--surface-2)' }} /><Bar dataKey="n" name="Listings" fill="#22375a" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div></Card>
        <Card><CardHeader title="Users by role" /><div className="overview-row"><ResponsiveContainer width="55%"><PieChart><Pie data={roleData} dataKey="value" innerRadius={50} outerRadius={85} paddingAngle={3}>{roleData.map((_, i) => <Cell key={i} fill={CHART_COLORS[i]} />)}</Pie><Tooltip {...tooltipStyle} /></PieChart></ResponsiveContainer><ul className="overview-list">{roleData.map((s, i) => <li key={s.name} className="overview-item-2"><span className="chart-dot overview-label" style={{ '--dot-color': CHART_COLORS[i] } as CSSProperties} /><span className="flex-1">{s.name}</span><b>{s.value}</b></li>)}</ul></div></Card>
      </div>
      <div className="overview-grid-4">
        <Card className="lg:col-span-2">
          <CardHeader title="Recent activity log" action={<Link to="/dashboard/logs" className="overview-link">All logs</Link>} />
          <ul>{logs.slice(0, 7).map((l) => <li key={l.id} className="admin-overview-item"><Badge tone={l.severity === 'critical' ? 'red' : l.severity === 'warning' ? 'amber' : 'neutral'}>{l.category}</Badge><span className="font-semibold">{l.actorName}</span><span className="admin-overview-label">{l.action}: {l.target}</span><span className="admin-overview-label-2">{timeAgo(l.at)}</span></li>)}</ul>
        </Card>
        <Card className="p-5">
          <p className="font-bold">Trust & integrity</p>
          <div className="admin-overview-box">
            <div className="admin-overview-row"><span className="text-muted">Documents registered</span><b>{docs.length}</b></div>
            <div className="admin-overview-row"><span className="text-muted">Verified</span><b className="text-teal-600">{docs.filter((d) => d.status === 'Verified').length}</b></div>
            <div className="admin-overview-row"><span className="text-muted">Changed (alerts)</span><b className="text-red-600">{docs.filter((d) => d.status === 'Changed').length}</b></div>
            <div className="admin-overview-row"><span className="text-muted">Warnings in log</span><b>{logs.filter((l) => l.severity !== 'info').length}</b></div>
          </div>
          <Link to="/dashboard/security" className={buttonVariants({ variant: 'outline', size: 'sm', className: 'mt-5 w-full' })}><ShieldCheck /> Security monitoring</Link>
        </Card>
      </div>
    </>
  )
}

// every role has its own overview
export function Overview() {
  const user = useCurrentUser()!
  return user.role === 'buyer' ? <BuyerOverview /> : user.role === 'seller' ? <SellerOverview /> : user.role === 'agent' ? <AgentOverview /> : <AdminOverview />
}

// buyer pages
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
      {list.length === 0 ? <Card><EmptyState icon={mode === 'saved' ? Heart : History} title={mode === 'saved' ? 'No saved properties yet' : 'Nothing viewed yet'} action={<Link to="/dashboard/discover"><Button>Discover properties</Button></Link>} /></Card> : <div className="saved-list-grid">{list.map((p, i) => <PropertyCard key={p.id} property={p} index={i} />)}</div>}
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
  const lead = myLeads.find((l) => l.id === leadId) ?? myLeads[0]
  const noLead = user.role === 'agent' && !lead
  const [p, setP] = useState<Preferences>(stored ?? { budget: 800000, city: 'Any', category: 'Any', beds: 2, baths: 1, amenities: [], listingType: 'sale' })
  const eff: Preferences = user.role === 'agent' && lead ? { budget: lead.budget, city: lead.preferredCity, category: 'Any', beds: 0, baths: 0, amenities: [], listingType: lead.intent === 'Rent' ? 'rent' : 'sale' } : p
  const live = props.filter((x) => x.status === 'Active')
  const recs = noLead ? [] : recommend(live, eff, user.role === 'buyer' ? saved ?? [] : [])
  const set = (x: Partial<Preferences>) => setP((o) => ({ ...o, ...x }))
  return (
    <div>
      <PageHeader eyebrow="Recommendation engine" title={user.role === 'agent' ? 'AI Recommendations for leads' : 'Recommended properties'} description="Content-based ranking over budget, location, type, rooms, amenities and saved-property affinity. Change the inputs and results re-rank instantly." actions={<DemoBadge>Deterministic demo model</DemoBadge>} />
      <div className="recommendations-strong-matches-grid">
        <Card className="recommendations-card">
          {user.role === 'agent' ? (
            <>
              <Field label="Recommend for lead"><Select value={lead?.id ?? ''} disabled={noLead} onChange={(e) => setLeadId(e.target.value)}>{noLead && <option value="">No open leads</option>}{myLeads.map((l) => <option key={l.id} value={l.id}>{l.name} · {l.preferredCity}</option>)}</Select></Field>
              {lead && <div className="recommendations-budget-box"><p><b>Budget:</b> {lead.intent === 'Rent' ? `${formatUSD(lead.budget)}/mo` : formatUSD(lead.budget)}</p><p><b>City:</b> {lead.preferredCity}</p><p><b>Intent:</b> {lead.intent}</p><p><b>Timeline:</b> {lead.timeline}</p></div>}
            </>
          ) : (
            <div className="space-y-4">
              <Field label="Intent"><Select value={p.listingType} onChange={(e) => set({ listingType: e.target.value as 'sale' | 'rent', budget: e.target.value === 'rent' ? 4000 : 800000 })}><option value="sale">Buy</option><option value="rent">Rent</option></Select></Field>
              <Field label={`Budget: ${formatUSD(p.budget)}${p.listingType === 'rent' ? '/mo' : ''}`}><input type="range" className="recommendations-budget-input" min={p.listingType === 'rent' ? 1500 : 300000} max={p.listingType === 'rent' ? 8000 : 5000000} step={p.listingType === 'rent' ? 100 : 25000} value={p.budget} onChange={(e) => set({ budget: +e.target.value })} aria-label="Budget" /></Field>
              <Field label="City"><Select value={p.city} onChange={(e) => set({ city: e.target.value })}><option>Any</option>{Object.keys(CITY_COORDS).map((c) => <option key={c}>{c}</option>)}</Select></Field>
              <Field label="Property type"><Select value={p.category} onChange={(e) => set({ category: e.target.value })}><option>Any</option>{['House', 'Condo', 'Townhouse', 'Apartment', 'Villa', 'Loft'].map((c) => <option key={c}>{c}</option>)}</Select></Field>
              <div className="recommendations-grid"><Field label="Min beds"><Input type="number" min={0} max={8} value={p.beds} onChange={(e) => set({ beds: +e.target.value })} /></Field><Field label="Min baths"><Input type="number" min={0} max={8} value={p.baths} onChange={(e) => set({ baths: +e.target.value })} /></Field></div>
              <div><p className="recommendations-must-have-amenities-text">Must-have amenities</p><div className="recommendations-grid-2">{AMENITIES.slice(0, 10).map((a) => <Checkbox key={a} id={`am-${a}`} label={<span className="text-xs">{a}</span>} checked={p.amenities.includes(a)} onChange={(v) => set({ amenities: v ? [...p.amenities, a] : p.amenities.filter((x) => x !== a) })} />)}</div></div>
              <Button className="w-full" onClick={() => { setPrefs(p); toast.success('Preferences saved; dashboard recommendations updated') }}>Save preferences</Button>
            </div>
          )}
        </Card>
        <div>
          {!noLead && <p className="recommendations-strong-matches-note">{plural(recs.filter((r) => r.match >= 50).length, 'strong match', 'strong matches')} of {plural(recs.length, 'candidate')}</p>}
          <div className="space-y-4">
            {recs.slice(0, 8).map((r, i) => (
              <motion.div key={r.property.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                <Card className="recommendations-card-2">
                  <Link to={`/property/${r.property.id}`} className="shrink-0"><SmartImage src={r.property.images[0]} alt={r.property.title} className="recommendations-image" /></Link>
                  <div className="overview-box">
                    <div className="recommendations-bd-row"><div><Link to={`/property/${r.property.id}`} className="recommendations-link">{r.property.title}</Link><p className="overview-note-2">{r.property.city}, {r.property.state} · {priceLabel(r.property.price, r.property.listingType)} · {r.property.beds} bd / {r.property.baths} ba</p></div><div className="text-right"><p className="font-display recommendations-text">{r.match}%</p><p className="recommendations-match-note">match</p></div></div>
                    <Progress value={r.match} tone="teal" className="mt-2 h-1.5" />
                    <ul className="recommendations-list">{r.reasons.slice(0, 3).map((x) => <li key={x} className="recommendations-item"><Lightbulb className="recommendations-lightbulb-icon" />{x}</li>)}</ul>
                    <div className="recommendations-group">{user.role === 'buyer' && saved?.includes(r.property.id) && <Badge tone="gold">Saved</Badge>}{r.matched.map((m) => <Badge key={m} tone="teal">{m}</Badge>)}</div>
                  </div>
                </Card>
              </motion.div>
            ))}
            {noLead ? <Card><EmptyState title="No open leads" description="Add a lead, or wait for a buyer to contact you. Matching homes will show here." action={<Link to="/dashboard/leads"><Button>Go to leads</Button></Link>} /></Card>
              : recs.length === 0 && <Card><EmptyState title="No candidates" description="Try switching intent or changing the city." /></Card>}
          </div>
        </div>
      </div>
    </div>
  )
}

export { Bell, FileText }
