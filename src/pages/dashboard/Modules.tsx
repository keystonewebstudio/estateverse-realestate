import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Bell, BellOff, Calculator, CalendarDays, History, Megaphone, MessageSquare, Plus, Search, Send, Trash2, Users } from 'lucide-react'
import { matchesSearchParams, openHouseOver, useCurrentUser, useStore } from '@/store/useStore'
import { useDb, useScoped } from '@/store/useScoped'
import { canMessage, clientBuyerIds, clientSellerIds } from '@/lib/scope'
import { Button } from '@/components/ui/button'
import { ConfirmDialog, Dialog } from '@/components/ui/dialog'
import { Field, Input, Select, Textarea } from '@/components/ui/form'
import { Avatar, Badge, Card, CardHeader, DemoBadge, EmptyState, PageHeader, Segmented, StatCard, Table, Td, Th } from '@/components/ui/misc'
import { SmartImage } from '@/components/ui/SmartImage'
import { report } from '@/lib/feedback'
import { canManageProperty, roleLabel, teamAgentIds } from '@/lib/permissions'
import { affordability, investment, mortgage } from '@/lib/calculators'
import { addDays, cn, formatCompactUSD, formatDate, formatDateTime, formatTime, formatUSD, isoDate, timeAgo } from '@/lib/utils'
import type { OpenHouse, Role } from '@/types'

/* =================== OPEN HOUSES =================== */
export function OpenHouses() {
  const user = useCurrentUser()!
  const { openHouses: all, managedProperties } = useScoped()
  const props = useStore((s) => s.properties)
  const users = useStore((s) => s.users)
  const { create, reschedule, attend, register, unregister, cancel } = {
    create: useStore((s) => s.createOpenHouse), reschedule: useStore((s) => s.rescheduleOpenHouse), attend: useStore((s) => s.markAttendance),
    register: useStore((s) => s.registerOpenHouse), unregister: useStore((s) => s.unregisterOpenHouse), cancel: useStore((s) => s.cancelOpenHouse),
  }
  const host = user.role !== 'buyer'
  const hostable = managedProperties.filter((p) => p.status === 'Active')
  const [tab, setTab] = useState<'upcoming' | 'mine' | 'past'>(host ? 'mine' : 'upcoming')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<OpenHouse | null>(null)
  const [cancelId, setCancelId] = useState<string | null>(null)
  const [f, setF] = useState({ propertyId: '', date: isoDate(addDays(3)), start: '13:00', end: '15:00', capacity: '20', notes: '' })
  const today = isoDate(new Date())
  const visible = all.filter((o) => {
    const p = props.find((x) => x.id === o.propertyId)
    if (!p) return false
    const involved = canManageProperty(users, user, p) || o.attendees.includes(user.id)
    if (tab === 'past') return involved && openHouseOver(o)
    if (tab === 'mine') return involved && !openHouseOver(o)
    return !openHouseOver(o) && !o.cancelled && p.status === 'Active'
  }).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start) * (tab === 'past' ? -1 : 1))
  const save = () => {
    const v = { date: f.date, start: f.start, end: f.end, capacity: Number(f.capacity), notes: f.notes.trim() }
    if (report(editing ? reschedule(editing.id, v) : create({ propertyId: f.propertyId, ...v }))) { setOpen(false); setEditing(null) }
  }
  return (
    <div>
      <PageHeader eyebrow="Events" title="Open Houses" description={host ? 'Schedule open houses for listings you own or that are assigned to you, and track registrations and attendance.' : 'Browse upcoming open houses and register to attend.'}
        actions={<><Segmented value={tab} onChange={setTab} options={[{ value: 'upcoming', label: 'All upcoming' }, { value: 'mine', label: host ? 'Managing' : 'Registered' }, { value: 'past', label: 'Past' }]} />{host && <Button onClick={() => { setEditing(null); setF({ ...f, propertyId: hostable[0]?.id ?? '' }); setOpen(true) }}><Plus /> Schedule</Button>}</>} />
      {visible.length === 0 ? <Card><EmptyState icon={CalendarDays} title="No open houses here" /></Card> : (
        <div className="grid gap-4 lg:grid-cols-2">
          {visible.map((o) => {
            const p = props.find((x) => x.id === o.propertyId)!
            const mine = o.attendees.includes(user.id)
            const manages = canManageProperty(users, user, p)
            const over = openHouseOver(o)
            const canMark = manages && !o.cancelled && o.date <= today
            return (
              <Card key={o.id} className={cn('flex gap-4 p-4', o.cancelled && 'opacity-60')}>
                <SmartImage src={p.images[0]} alt={p.title} className="h-28 w-32 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1 text-sm">
                  <div className="flex items-start justify-between gap-2"><Link to={`/property/${p.id}`} className="font-bold hover:underline">{p.title}</Link>{o.cancelled ? <Badge tone="red">Cancelled</Badge> : over ? <Badge>{o.attended ? `${o.attended.length}/${o.attendees.length} attended` : 'Finished'}</Badge> : <Badge tone="teal">{o.attendees.length}/{o.capacity} registered</Badge>}</div>
                  <p className="text-xs text-muted">{p.address}, {p.city}, {p.state} {p.zip}</p>
                  <p className="mt-1 font-semibold">{formatDate(o.date)} · {formatTime(o.start)} – {formatTime(o.end)}</p>
                  {o.notes && <p className="text-xs text-muted">{o.notes}</p>}
                  {manages && o.attendees.length > 0 && (canMark ? (
                    <div className="mt-2 space-y-1 text-xs"><p className="font-semibold">Who came?</p>{o.attendees.map((a) => <label key={a} className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-[#3f8f86]" checked={!!o.attended?.includes(a)} onChange={(e) => report(attend(o.id, a, e.target.checked))} /> {users.find((u) => u.id === a)?.name ?? 'Former user'}</label>)}</div>
                  ) : <p className="mt-1 text-xs">Registered: {o.attendees.map((a) => users.find((u) => u.id === a)?.name ?? 'Former user').join(', ')}</p>)}
                  {!o.cancelled && !over && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {user.role === 'buyer' && (mine ? <Button size="sm" variant="outline" onClick={() => report(unregister(o.id))}>Cancel registration</Button> : <Button size="sm" variant="teal" disabled={o.attendees.length >= o.capacity} onClick={() => report(register(o.id))}>{o.attendees.length >= o.capacity ? 'Full' : 'Register'}</Button>)}
                      {manages && <Button size="sm" variant="outline" onClick={() => { setEditing(o); setF({ propertyId: o.propertyId, date: o.date, start: o.start, end: o.end, capacity: String(o.capacity), notes: o.notes }); setOpen(true) }}>Reschedule / edit</Button>}
                      {manages && <Button size="sm" variant="ghost" className="text-red-600" onClick={() => setCancelId(o.id)}>Cancel event</Button>}
                    </div>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}
      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setEditing(null) }} title={editing ? 'Reschedule or edit open house' : 'Schedule an open house'} description={editing ? `${props.find((p) => p.id === editing.propertyId)?.title} · ${editing.attendees.length} registered` : undefined} footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={save} disabled={!editing && !hostable.length}>{editing ? 'Save changes' : 'Schedule'}</Button></>}>
        {!editing && hostable.length === 0 ? <p className="text-sm text-muted">There is no active listing you can host an open house for.</p> : (
          <div className="grid gap-4 sm:grid-cols-2">
            {!editing && <Field label="Property" htmlFor="oh-prop" className="sm:col-span-2"><Select id="oh-prop" value={f.propertyId} onChange={(e) => setF({ ...f, propertyId: e.target.value })}>{hostable.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</Select></Field>}
            <Field label="Date" htmlFor="oh-date"><Input id="oh-date" type="date" min={isoDate(addDays(1))} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
            <Field label="Capacity" htmlFor="oh-cap"><Input id="oh-cap" type="number" min={1} max={200} value={f.capacity} onChange={(e) => setF({ ...f, capacity: e.target.value })} /></Field>
            <Field label="Start" htmlFor="oh-start"><Input id="oh-start" type="time" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></Field>
            <Field label="End" htmlFor="oh-end"><Input id="oh-end" type="time" value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} /></Field>
            <Field label="Notes" className="sm:col-span-2"><Textarea value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
            {editing && editing.attendees.length > 0 && <p className="text-xs text-muted sm:col-span-2">If the date or time changes, everyone registered is notified.</p>}
          </div>
        )}
      </Dialog>
      <ConfirmDialog open={!!cancelId} onOpenChange={(v) => !v && setCancelId(null)} title="Cancel this open house?" description="Everyone registered will be told. This can't be undone." danger confirmLabel="Cancel event" onConfirm={() => { report(cancel(cancelId!)) }} />
    </div>
  )
}

/* =================== MESSAGES =================== */
export function Messages() {
  const user = useCurrentUser()!
  const threadsAll = useStore((s) => s.threads)
  const msgsAll = useStore((s) => s.messages)
  const users = useStore((s) => s.users)
  const props = useStore((s) => s.properties)
  const send = useStore((s) => s.sendMessage)
  const markRead = useStore((s) => s.markThreadRead)
  const startThread = useStore((s) => s.startThread)
  const [params, setParams] = useSearchParams()
  const threads = threadsAll.filter((t) => t.participantIds.includes(user.id)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const active = threads.find((t) => t.id === params.get('t')) ?? threads[0]
  const msgs = msgsAll.filter((m) => m.threadId === active?.id)
  const [text, setText] = useState('')
  const [newOpen, setNewOpen] = useState(false)
  const [to, setTo] = useState('')
  const [subject, setSubject] = useState('')
  const [first, setFirst] = useState('')
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { if (active) markRead(active.id) }, [active, msgs.length, markRead])
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }) }, [msgs.length, active?.id])
  const db = useDb()
  const contacts = users.filter((u) => canMessage(db, user, u))
  const other = (pids: string[]) => users.find((u) => u.id === pids.find((p) => p !== user.id))
  return (
    <div>
      <PageHeader eyebrow="Inbox" title="Messages" description="Conversations with agents, buyers, sellers and landlords. Property inquiries and inquiry replies arrive here." actions={<Button onClick={() => { setTo(contacts[0]?.id ?? ''); setNewOpen(true) }}><Plus /> New message</Button>} />
      <Card className="grid min-h-[520px] overflow-hidden md:grid-cols-[300px_1fr]">
        <ul className="max-h-[600px] overflow-y-auto border-b border-line md:border-r md:border-b-0 scrollbar-thin">
          {threads.length === 0 && <p className="p-5 text-sm text-muted">No conversations yet.</p>}
          {threads.map((t) => {
            const o = other(t.participantIds)
            const unread = msgsAll.filter((m) => m.threadId === t.id && !m.readBy.includes(user.id)).length
            const last = [...msgsAll].reverse().find((m) => m.threadId === t.id)
            return (
              <li key={t.id}>
                <button onClick={() => setParams({ t: t.id })} className={cn('flex w-full gap-3 border-b border-line px-4 py-3 text-left transition hover:bg-[var(--surface-2)]', active?.id === t.id && 'bg-[var(--surface-2)]')}>
                  <Avatar name={o?.name ?? '?'} size={36} />
                  <div className="min-w-0 flex-1"><div className="flex justify-between gap-2"><p className="truncate text-sm font-bold">{o?.name}</p>{unread > 0 && <span className="rounded-full bg-gold-400 px-1.5 text-[10px] font-bold text-navy-950">{unread}</span>}</div><p className="truncate text-xs text-muted">{t.subject}</p><p className="truncate text-[11px] text-muted">{last?.text}</p></div>
                </button>
              </li>
            )
          })}
        </ul>
        {active ? (
          <div className="flex flex-col">
            <div className="border-b border-line px-5 py-3"><p className="font-bold">{other(active.participantIds)?.name} <span className="text-xs font-normal text-muted">· {roleLabel[other(active.participantIds)?.role ?? 'buyer']}</span></p><p className="text-xs text-muted">{active.subject}{active.propertyId && <> · <Link to={`/property/${active.propertyId}`} className="underline">{props.find((p) => p.id === active.propertyId)?.title ?? 'listing'}</Link></>}</p></div>
            <div className="flex-1 space-y-3 overflow-y-auto p-5 scrollbar-thin" style={{ maxHeight: 440 }}>
              {msgs.map((m) => (
                <div key={m.id} className={cn('flex', m.fromId === user.id && 'justify-end')}>
                  <div className={cn('max-w-[80%] rounded-2xl px-4 py-2 text-sm', m.fromId === user.id ? 'rounded-tr-sm bg-navy-900 text-white dark:bg-gold-400 dark:text-navy-950' : 'rounded-tl-sm surface-2')}>
                    <p className="whitespace-pre-wrap">{m.text}</p>
                    <p className="mt-1 text-[10px] opacity-60">{formatDateTime(m.at)}</p>
                  </div>
                </div>
              ))}
              <div ref={end} />
            </div>
            <form onSubmit={(e) => { e.preventDefault(); if (report(send(active.id, text), 'Message sent')) setText('') }} className="flex gap-2 border-t border-line p-3">
              <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a message…" aria-label="Message" />
              <Button type="submit" size="icon" aria-label="Send" disabled={!text.trim()}><Send /></Button>
            </form>
          </div>
        ) : <EmptyState icon={MessageSquare} title="Select a conversation" />}
      </Card>
      <Dialog open={newOpen} onOpenChange={setNewOpen} title="New message" footer={<><Button variant="outline" onClick={() => setNewOpen(false)}>Cancel</Button><Button disabled={!to} onClick={() => { const r = startThread(to, subject, first); if (report(r, 'Message sent')) { setNewOpen(false); setFirst(''); setSubject(''); if (r.ok && r.id) setParams({ t: r.id }) } }}>Send</Button></>}>
        <div className="space-y-4">
          <Field label="To"><Select value={to} onChange={(e) => setTo(e.target.value)}>{contacts.length === 0 && <option value="">Nobody to message yet</option>}{contacts.map((u) => <option key={u.id} value={u.id}>{u.name} · {roleLabel[u.role]}</option>)}</Select></Field>
          <Field label="Subject"><Input value={subject} onChange={(e) => setSubject(e.target.value)} /></Field>
          <Field label="Message"><Textarea value={first} onChange={(e) => setFirst(e.target.value)} /></Field>
        </div>
      </Dialog>
    </div>
  )
}

/* =================== SAVED SEARCHES & HISTORY =================== */
export function SavedSearches() {
  const user = useCurrentUser()!
  const searches = useStore((s) => s.savedSearches).filter((x) => x.userId === user.id)
  const history = useStore((s) => s.searchHistory).filter((h) => h.userId === user.id)
  const props = useStore((s) => s.properties)
  const del = useStore((s) => s.deleteSearch)
  const toggle = useStore((s) => s.toggleSearchAlerts)
  const clear = useStore((s) => s.clearSearchHistory)
  const nav = useNavigate()
  const live = props.filter((p) => p.status === 'Active' || p.status === 'Pending')
  const run = (params: Record<string, string>) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString()
    nav(`/properties?${qs}`)
  }
  return (
    <div>
      <PageHeader eyebrow="Search" title="Saved searches & history" description="Saved searches alert you when a newly approved listing matches. Save one from the marketplace after applying filters." actions={<Link to="/properties"><Button variant="outline"><Search /> Open marketplace</Button></Link>} />
      <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <Card>
          <CardHeader title="Saved searches" />
          {searches.length === 0 ? <EmptyState icon={Search} title="No saved searches" description="Apply filters in the marketplace and click 'Save search'." /> : (
            <ul>{searches.map((s) => {
              const n = live.filter((p) => matchesSearchParams(p, s.params)).length
              return (
                <li key={s.id} className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-4 last:border-0">
                  <div className="min-w-0 flex-1"><p className="font-semibold">{s.name}</p><p className="truncate text-xs text-muted">{Object.entries(s.params).map(([k, v]) => `${k}: ${v.replace(/\|/g, ', ')}`).join(' · ')}</p><p className="text-xs text-muted">{n} current match{n === 1 ? '' : 'es'} · saved {formatDate(s.createdAt)}</p></div>
                  <Button size="sm" variant="outline" onClick={() => run(s.params)}>Run</Button>
                  <Button size="icon-sm" variant="ghost" onClick={() => toggle(s.id)} aria-label={s.alerts ? 'Turn off alerts' : 'Turn on alerts'} title={s.alerts ? 'Alerts on' : 'Alerts off'}>{s.alerts ? <Bell className="text-gold-500" /> : <BellOff />}</Button>
                  <Button size="icon-sm" variant="ghost" onClick={() => del(s.id)} aria-label="Delete saved search"><Trash2 /></Button>
                </li>
              )
            })}</ul>
          )}
        </Card>
        <Card>
          <CardHeader title="Search history" action={history.length > 0 && <Button size="sm" variant="ghost" onClick={clear}>Clear</Button>} />
          {history.length === 0 ? <EmptyState icon={History} title="No searches yet" /> : (
            <ul>{history.slice(0, 25).map((h) => <li key={h.id} className="flex items-center justify-between gap-2 border-b border-line px-5 py-2.5 text-sm last:border-0"><button className="min-w-0 truncate text-left font-semibold hover:underline" onClick={() => (h.kind === 'ai' ? nav(`/dashboard/ai/search?q=${encodeURIComponent(h.query)}`) : run({ q: h.query }))}>{h.query}</button><span className="shrink-0 text-xs text-muted"><Badge>{h.kind === 'ai' ? 'AI' : 'Search'}</Badge> {h.resultCount} results · {timeAgo(h.at)}</span></li>)}</ul>
          )}
        </Card>
      </div>
    </div>
  )
}

/* =================== BROKER TEAM =================== */
export function Team() {
  const user = useCurrentUser()!
  const users = useStore((s) => s.users)
  const leads = useStore((s) => s.leads)
  const props = useStore((s) => s.properties)
  const reassignLead = useStore((s) => s.reassignLead)
  const reassignProp = useStore((s) => s.reassignPropertyAgent)
  const canAssign = !!user.teamAccess // granted per broker by the administrator
  const memberIds = teamAgentIds(users, user)
  const team = users.filter((u) => memberIds.includes(u.id))
  const [tab, setTab] = useState<'members' | 'leads' | 'listings'>('members')
  const teamLeads = leads.filter((l) => team.some((t) => t.id === l.agentId) && l.stage !== 'Closed')
  const teamProps = props.filter((p) => team.some((t) => t.id === p.agentId))
  return (
    <div>
      <PageHeader eyebrow="Brokerage" title="Team Management" description="Team performance. Working on members' leads and listings needs team access, which only the administrator can turn on." actions={<Segmented value={tab} onChange={setTab} options={[{ value: 'members', label: 'Members' }, ...(canAssign ? [{ value: 'leads' as const, label: 'Lead assignment' }, { value: 'listings' as const, label: 'Listing assignment' }] : [])]} />} />
      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Team members" value={team.length} icon={Users} />
        <StatCard label="Open team leads" value={teamLeads.length} icon={Users} tone="gold" delay={0.05} />
        <StatCard label="Team listings" value={teamProps.filter((p) => p.status === 'Active').length} icon={Users} tone="teal" delay={0.1} />
        <StatCard label="Closed volume" value={formatCompactUSD(leads.filter((l) => team.some((t) => t.id === l.agentId) && l.stage === 'Closed').reduce((s, l) => s + (l.closedValue ?? 0), 0))} icon={Users} tone="violet" delay={0.15} />
      </div>
      {!canAssign && <Card className="mb-5 p-4 text-sm"><b>Team access is off.</b> You see team totals here, but you can only open and work on properties and leads assigned to you. Ask the administrator if you need to manage your team's records.</Card>}
      <Card>
        {tab === 'members' && (
          <Table>
            <thead><tr><Th>Agent</Th><Th>Open leads</Th><Th>Avg. score</Th><Th>Active listings</Th><Th>Closed deals</Th><Th>License</Th></tr></thead>
            <tbody>{team.map((a) => { const ls = leads.filter((l) => l.agentId === a.id); const open = ls.filter((l) => l.stage !== 'Closed'); return <tr key={a.id}><Td><div className="flex items-center gap-3"><Avatar name={a.name} size={32} /><div><p className="font-semibold">{a.name} {a.isBroker && <Badge tone="gold">Broker</Badge>}</p><p className="text-xs text-muted">{a.city}, {a.state}</p></div></div></Td><Td>{open.length}</Td><Td>{open.length ? Math.round(open.reduce((s, l) => s + l.score, 0) / open.length) : '—'}</Td><Td>{props.filter((p) => p.agentId === a.id && p.status === 'Active').length}</Td><Td>{a.dealsClosed ?? 0}</Td><Td>{a.licenseState ?? '—'}</Td></tr> })}</tbody>
          </Table>
        )}
        {tab === 'leads' && (
          <Table>
            <thead><tr><Th>Lead</Th><Th>Stage</Th><Th>Score</Th><Th>Assigned agent</Th></tr></thead>
            <tbody>{teamLeads.map((l) => <tr key={l.id}><Td><Link to={`/dashboard/leads/${l.id}`} className="font-semibold hover:underline">{l.name}</Link><p className="text-xs text-muted">{l.preferredCity} · {l.source}</p></Td><Td><Badge>{l.stage}</Badge></Td><Td>{l.score}</Td><Td><Select value={l.agentId} onChange={(e) => report(reassignLead(l.id, e.target.value))} className="h-8 w-44 text-xs" aria-label={`Agent for ${l.name}`}>{team.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Td></tr>)}</tbody>
          </Table>
        )}
        {tab === 'listings' && (
          <Table>
            <thead><tr><Th>Listing</Th><Th>Status</Th><Th>Assigned agent</Th></tr></thead>
            <tbody>{teamProps.filter((p) => p.status !== 'Sold').map((p) => <tr key={p.id}><Td><Link to={`/property/${p.id}`} className="font-semibold hover:underline">{p.title}</Link><p className="text-xs text-muted">{p.city}, {p.state}</p></Td><Td><Badge>{p.status}</Badge></Td><Td><Select value={p.agentId} onChange={(e) => report(reassignProp(p.id, e.target.value))} className="h-8 w-44 text-xs" aria-label={`Agent for ${p.title}`}>{team.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Td></tr>)}</tbody>
          </Table>
        )}
      </Card>
    </div>
  )
}

/* =================== CLIENTS =================== */
export function Clients() {
  const user = useCurrentUser()!
  const users = useStore((s) => s.users)
  const db = useDb()
  const { leads, offers, appointments: appts, managedProperties: props } = useScoped()
  const [tab, setTab] = useState<'buyers' | 'sellers'>('buyers')
  const buyerIds = useMemo(() => clientBuyerIds(db, user), [db, user])
  const sellerIds = useMemo(() => clientSellerIds(db, user), [db, user])
  const buyers = users.filter((u) => buyerIds.has(u.id)).map((b) => ({ u: b, lead: leads.find((l) => l.email.toLowerCase() === b.email.toLowerCase()), offers: offers.filter((o) => o.buyerId === b.id).length, viewings: appts.filter((a) => a.buyerId === b.id).length }))
  const sellers = users.filter((u) => sellerIds.has(u.id)).map((s) => ({ u: s, listings: props.filter((p) => p.sellerId === s.id) }))
  return (
    <div>
      <PageHeader eyebrow="CRM" title="Clients" description="People you are working with: buyers active on your assigned properties or in your leads, and the owners of those properties." actions={<Segmented value={tab} onChange={setTab} options={[{ value: 'buyers', label: `Buyers (${buyers.length})` }, { value: 'sellers', label: `Sellers (${sellers.length})` }]} />} />
      <Card>
        {tab === 'buyers' ? (
          buyers.length === 0 ? <EmptyState icon={Users} title="No buyer clients yet" /> : (
            <Table><thead><tr><Th>Buyer</Th><Th>Lead stage</Th><Th>Viewings</Th><Th>Offers</Th><Th>Contact</Th></tr></thead>
              <tbody>{buyers.map(({ u, lead, offers: o, viewings }) => <tr key={u.id}><Td><div className="flex items-center gap-3"><Avatar name={u.name} size={32} /><div><p className="font-semibold">{u.name}</p><p className="text-xs text-muted">{u.city}, {u.state}</p></div></div></Td><Td>{lead ? <Link to={`/dashboard/leads/${lead.id}`}><Badge>{lead.stage}</Badge></Link> : '—'}</Td><Td>{viewings}</Td><Td>{o}</Td><Td className="text-xs">{u.email}<br />{u.phone}</Td></tr>)}</tbody></Table>
          )
        ) : (
          sellers.length === 0 ? <EmptyState icon={Users} title="No seller clients yet" /> : (
            <Table><thead><tr><Th>Seller / Landlord</Th><Th>Listings</Th><Th>Active</Th><Th>Contact</Th></tr></thead>
              <tbody>{sellers.map(({ u, listings }) => <tr key={u.id}><Td><div className="flex items-center gap-3"><Avatar name={u.name} size={32} /><p className="font-semibold">{u.name}</p></div></Td><Td className="max-w-72 text-xs">{listings.map((p) => p.title).join(', ')}</Td><Td>{listings.filter((p) => p.status === 'Active').length}</Td><Td className="text-xs">{u.email}<br />{u.phone}</Td></tr>)}</tbody></Table>
          )
        )}
      </Card>
    </div>
  )
}

/* =================== CALCULATORS =================== */
function Num({ label, value, onChange, step = 1, suffix, hint }: { label: string; value: number; onChange: (n: number) => void; step?: number; suffix?: string; hint?: string }) {
  return (
    <Field label={label} hint={hint}>
      <div className="relative">
        <Input type="number" step={step} min={0} value={Number.isFinite(value) ? value : 0} onChange={(e) => onChange(Math.max(0, +e.target.value || 0))} className={suffix ? 'pr-12' : undefined} />
        {suffix && <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted">{suffix}</span>}
      </div>
    </Field>
  )
}
const Row = ({ k, v, strong }: { k: string; v: string; strong?: boolean }) => <div className={cn('flex justify-between border-b border-line py-1.5 text-sm last:border-0', strong && 'font-bold')}><span className={strong ? '' : 'text-muted'}>{k}</span><span>{v}</span></div>

export function Calculators({ embedded }: { embedded?: boolean }) {
  const [tab, setTab] = useState<'mortgage' | 'afford' | 'invest'>('mortgage')
  const [m, setM] = useState({ price: 725000, downPct: 20, ratePct: 6.75, years: 30, taxRatePct: 1.1, insuranceYear: 2400, hoaMonth: 0, pmiRatePct: 0.6 })
  const [a, setA] = useState({ annualIncome: 165000, monthlyDebts: 650, downPayment: 120000, ratePct: 6.75, years: 30, taxRatePct: 1.1, insuranceYear: 2400, hoaMonth: 0 })
  const [inv, setInv] = useState({ price: 545000, downPct: 25, closingCostsPct: 3, ratePct: 7.25, years: 30, monthlyRent: 3600, vacancyPct: 5, taxYear: 10355, insuranceYear: 2100, hoaMonth: 120, maintenancePct: 6, managementPct: 8 })
  const mr = mortgage(m)
  const ar = affordability(a)
  const ir = investment(inv)
  const content = (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-3"><Segmented value={tab} onChange={setTab} options={[{ value: 'mortgage', label: 'Mortgage' }, { value: 'afford', label: 'Affordability' }, { value: 'invest', label: 'Investment' }]} /><DemoBadge>Estimates only, not financial advice</DemoBadge></div>
      {tab === 'mortgage' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="grid gap-4 p-5 sm:grid-cols-2">
            <Num label="Home price" value={m.price} step={5000} suffix="USD" onChange={(v) => setM({ ...m, price: v })} />
            <Num label="Down payment" value={m.downPct} step={1} suffix="%" onChange={(v) => setM({ ...m, downPct: Math.min(100, v) })} hint={formatUSD(mr.down)} />
            <Num label="Interest rate (APR)" value={m.ratePct} step={0.05} suffix="%" onChange={(v) => setM({ ...m, ratePct: Math.min(25, v) })} />
            <Field label="Loan term"><Select value={m.years} onChange={(e) => setM({ ...m, years: +e.target.value })}><option value={30}>30 years</option><option value={20}>20 years</option><option value={15}>15 years</option><option value={10}>10 years</option></Select></Field>
            <Num label="Property tax rate" value={m.taxRatePct} step={0.05} suffix="%/yr" onChange={(v) => setM({ ...m, taxRatePct: v })} />
            <Num label="Home insurance" value={m.insuranceYear} step={100} suffix="$/yr" onChange={(v) => setM({ ...m, insuranceYear: v })} />
            <Num label="HOA fees" value={m.hoaMonth} step={10} suffix="$/mo" onChange={(v) => setM({ ...m, hoaMonth: v })} />
            <Num label="PMI rate (if < 20% down)" value={m.pmiRatePct} step={0.05} suffix="%/yr" onChange={(v) => setM({ ...m, pmiRatePct: v })} />
          </Card>
          <Card className="p-5">
            <p className="text-sm text-muted">Estimated monthly payment</p>
            <p className="font-display text-5xl font-semibold">{formatUSD(mr.total)}</p>
            <div className="mt-4">
              <Row k="Principal & interest" v={formatUSD(mr.pi)} /><Row k="Property tax" v={formatUSD(mr.tax)} /><Row k="Home insurance" v={formatUSD(mr.insurance)} /><Row k="HOA" v={formatUSD(mr.hoa)} /><Row k="PMI" v={mr.pmi ? formatUSD(mr.pmi) : 'Not required (≥ 20% down)'} />
              <Row k="Loan amount" v={formatUSD(mr.loan)} strong /><Row k={`Total interest over ${m.years} years`} v={formatUSD(mr.totalInterest)} />
            </div>
          </Card>
        </div>
      )}
      {tab === 'afford' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="grid gap-4 p-5 sm:grid-cols-2">
            <Num label="Gross annual income" value={a.annualIncome} step={1000} suffix="USD" onChange={(v) => setA({ ...a, annualIncome: v })} />
            <Num label="Monthly debt payments" value={a.monthlyDebts} step={50} suffix="$/mo" onChange={(v) => setA({ ...a, monthlyDebts: v })} hint="Car, student loans, credit cards" />
            <Num label="Cash for down payment" value={a.downPayment} step={5000} suffix="USD" onChange={(v) => setA({ ...a, downPayment: v })} />
            <Num label="Interest rate (APR)" value={a.ratePct} step={0.05} suffix="%" onChange={(v) => setA({ ...a, ratePct: Math.min(25, v) })} />
            <Num label="Property tax rate" value={a.taxRatePct} step={0.05} suffix="%/yr" onChange={(v) => setA({ ...a, taxRatePct: v })} />
            <Num label="Home insurance" value={a.insuranceYear} step={100} suffix="$/yr" onChange={(v) => setA({ ...a, insuranceYear: v })} />
            <Num label="HOA fees" value={a.hoaMonth} step={10} suffix="$/mo" onChange={(v) => setA({ ...a, hoaMonth: v })} />
          </Card>
          <Card className="p-5">
            <p className="text-sm text-muted">You may be able to afford a home up to</p>
            <p className="font-display text-5xl font-semibold">{formatUSD(Math.floor(ar.maxPrice / 1000) * 1000)}</p>
            <div className="mt-4">
              <Row k="Gross monthly income" v={formatUSD(ar.grossMonthly)} /><Row k="Max housing payment" v={formatUSD(ar.housingBudget)} /><Row k="Estimated loan" v={formatUSD(ar.loan)} />
              <Row k="Housing-to-income (front-end)" v={`${(ar.frontEndRatio * 100).toFixed(1)}%`} /><Row k="Total debt-to-income (back-end)" v={`${(ar.backEndRatio * 100).toFixed(1)}%`} /><Row k="Limited by" v={ar.limitedBy} strong />
            </div>
            <p className="mt-3 text-xs text-muted">Uses the common 28% / 36% debt-to-income guideline. Lenders apply their own criteria; this is not a pre-approval.</p>
          </Card>
        </div>
      )}
      {tab === 'invest' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="grid gap-4 p-5 sm:grid-cols-2">
            <Num label="Purchase price" value={inv.price} step={5000} suffix="USD" onChange={(v) => setInv({ ...inv, price: v })} />
            <Num label="Down payment" value={inv.downPct} suffix="%" onChange={(v) => setInv({ ...inv, downPct: Math.min(100, v) })} />
            <Num label="Closing costs" value={inv.closingCostsPct} step={0.5} suffix="%" onChange={(v) => setInv({ ...inv, closingCostsPct: v })} />
            <Num label="Interest rate" value={inv.ratePct} step={0.05} suffix="%" onChange={(v) => setInv({ ...inv, ratePct: Math.min(25, v) })} />
            <Num label="Monthly rent" value={inv.monthlyRent} step={50} suffix="$/mo" onChange={(v) => setInv({ ...inv, monthlyRent: v })} />
            <Num label="Vacancy" value={inv.vacancyPct} suffix="%" onChange={(v) => setInv({ ...inv, vacancyPct: Math.min(100, v) })} />
            <Num label="Property tax" value={inv.taxYear} step={100} suffix="$/yr" onChange={(v) => setInv({ ...inv, taxYear: v })} />
            <Num label="Insurance" value={inv.insuranceYear} step={100} suffix="$/yr" onChange={(v) => setInv({ ...inv, insuranceYear: v })} />
            <Num label="HOA" value={inv.hoaMonth} step={10} suffix="$/mo" onChange={(v) => setInv({ ...inv, hoaMonth: v })} />
            <Num label="Maintenance" value={inv.maintenancePct} suffix="% rent" onChange={(v) => setInv({ ...inv, maintenancePct: v })} />
            <Num label="Property management" value={inv.managementPct} suffix="% rent" onChange={(v) => setInv({ ...inv, managementPct: v })} />
          </Card>
          <Card className="p-5">
            <div className="grid grid-cols-2 gap-3">
              {[['Cap rate', `${ir.capRate.toFixed(2)}%`], ['Cash-on-cash return', `${ir.cashOnCash.toFixed(2)}%`], ['Monthly cash flow', formatUSD(ir.monthlyCashFlow)], ['DSCR', Number.isFinite(ir.dscr) ? ir.dscr.toFixed(2) : '∞']].map(([k, v]) => <div key={k} className="rounded-xl surface-2 p-3"><p className="text-xs text-muted">{k}</p><p className={cn('font-display text-2xl font-semibold', k === 'Monthly cash flow' && ir.monthlyCashFlow < 0 && 'text-red-600')}>{v}</p></div>)}
            </div>
            <div className="mt-4">
              <Row k="Gross scheduled rent (yr)" v={formatUSD(ir.grossRent)} /><Row k="Vacancy loss" v={`−${formatUSD(ir.vacancy)}`} /><Row k="Operating expenses" v={`−${formatUSD(ir.opex)}`} /><Row k="Net operating income (NOI)" v={formatUSD(ir.noi)} strong />
              <Row k="Annual debt service" v={`−${formatUSD(ir.debtService)}`} /><Row k="Annual cash flow" v={formatUSD(ir.cashFlow)} strong /><Row k="Cash invested (down + closing)" v={formatUSD(ir.cashInvested)} /><Row k="Gross rent multiplier" v={ir.grm.toFixed(1)} />
            </div>
            <p className="mt-3 text-xs text-muted">Projections ignore appreciation, tax effects and capital expenditures. Results are not guaranteed.</p>
          </Card>
        </div>
      )}
    </>
  )
  if (embedded) return content
  return (
    <div>
      <PageHeader eyebrow="Tools" title="Mortgage, affordability & investment calculators" description="US-style calculations with property tax, insurance, HOA and PMI." actions={<Calculator className="size-6 text-gold-500" />} />
      {content}
    </div>
  )
}

export function PublicCalculators() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-10 lg:px-8">
      <p className="eyebrow mb-2">Tools</p>
      <h1 className="mb-6 text-4xl font-semibold sm:text-5xl">Home finance calculators</h1>
      <Calculators embedded />
    </div>
  )
}

/* =================== ANNOUNCEMENTS =================== */
export function Announcements() {
  const broadcast = useStore((s) => s.broadcast)
  const logs = useStore((s) => s.auditLogs)
  const users = useStore((s) => s.users)
  const [target, setTarget] = useState<Role | 'all'>('all')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const sent = useMemo(() => logs.filter((l) => l.action === 'Sent announcement').slice(0, 10), [logs])
  const me = useCurrentUser()!
  const requests = useStore((s) => s.supportRequests)
  const resolve = useStore((s) => s.resolveSupportRequest)
  const count = users.filter((u) => u.active && u.id !== me.id && (target === 'all' || u.role === target)).length
  return (
    <div>
      <PageHeader eyebrow="Communications" title="Announcements & contact requests" description="Send an in-app notification to every active user or to one role, and answer messages sent through the public Contact page." />
      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Card className="space-y-4 p-5">
          <Field label="Audience"><Select value={target} onChange={(e) => setTarget(e.target.value as Role | 'all')}><option value="all">All active users</option>{(['buyer', 'seller', 'agent', 'admin'] as Role[]).map((r) => <option key={r} value={r}>{roleLabel[r]}</option>)}</Select></Field>
          <Field label="Title"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Scheduled maintenance Saturday 2:00 AM ET" /></Field>
          <Field label="Message"><Textarea value={body} onChange={(e) => setBody(e.target.value)} /></Field>
          <Button onClick={() => { if (report(broadcast(target, title, body))) { setTitle(''); setBody('') } }}><Megaphone /> Send to {count} user{count === 1 ? '' : 's'}</Button>
        </Card>
        <Card>
          <CardHeader title="Recently sent" />
          {sent.length === 0 ? <p className="p-5 text-sm text-muted">No announcements yet.</p> : <ul>{sent.map((l) => <li key={l.id} className="border-b border-line px-5 py-3 text-sm last:border-0"><p className="font-semibold">{l.target}</p><p className="text-xs text-muted">{l.actorName} · {formatDateTime(l.at)}</p></li>)}</ul>}
        </Card>
      </div>
      <Card className="mt-6">
        <CardHeader title={`Contact requests (${requests.filter((r) => !r.resolved).length} open)`} description="Sent from the public Contact page" />
        {requests.length === 0 ? <p className="p-5 text-sm text-muted">No contact requests.</p> : (
          <ul>{requests.map((r) => (
            <li key={r.id} className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4 text-sm last:border-0">
              <div className="min-w-0 flex-1"><p className="font-semibold">{r.name} <Badge tone={r.resolved ? 'green' : 'amber'}>{r.resolved ? 'Resolved' : r.topic}</Badge></p><p className="text-xs text-muted">{r.email}{r.phone ? ` · ${r.phone}` : ''} · {formatDateTime(r.at)}</p><p className="mt-1 whitespace-pre-wrap">{r.message}</p></div>
              {!r.resolved && <div className="flex gap-2"><a href={`mailto:${r.email}?subject=${encodeURIComponent(`Re: ${r.topic}`)}`}><Button size="sm" variant="outline">Email</Button></a><Button size="sm" onClick={() => report(resolve(r.id))}>Mark resolved</Button></div>}
            </li>
          ))}</ul>
        )}
      </Card>
    </div>
  )
}
