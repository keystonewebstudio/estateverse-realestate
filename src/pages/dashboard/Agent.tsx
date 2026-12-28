import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeft, BarChart3, CalendarClock, ChevronLeft, ChevronRight, CircleDollarSign, Edit3, GripVertical, ListTodo, Mail, MessageCircle, Phone, Plus, Search, Target,
  Trash2, TrendingUp, Users, Video,
} from 'lucide-react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Funnel, FunnelChart, LabelList, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useCurrentUser, useStore } from '@/store/useStore'
import { useScoped } from '@/store/useScoped'
import { Button } from '@/components/ui/button'
import { ConfirmDialog, Dialog } from '@/components/ui/dialog'
import { Checkbox, Field, Input, Select } from '@/components/ui/form'
import { Avatar, Badge, Card, CardHeader, EmptyState, PageHeader, Progress, Segmented, StatCard, StatusBadge, Table, Td, Th } from '@/components/ui/misc'
import { scoreLead } from '@/lib/ai/recommend'
import { addDays, cn, formatCompactUSD, formatDate, formatDateTime, formatPhone, formatTime, formatUSD, isoDate, timeAgo } from '@/lib/utils'
import { LEAD_STAGES, type FollowUp, type Lead, type LeadStage, type Priority } from '@/types'
import { report } from '@/lib/feedback'
import { allowedLeadStages, canMoveLead, managedAgentIds } from '@/lib/permissions'

export const CHART_COLORS = ['#22375a', '#cfa452', '#3f8f86', '#8ec4bd', '#5f7aa5', '#dcbb76', '#94a8c8']
const tooltipStyle = { contentStyle: { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, fontSize: 12, color: 'var(--text)' } }

const useMyLeads = () => useScoped().leads

/* ============ LEAD FORM ============ */
type LeadDraft = Pick<Lead, 'name' | 'email' | 'phone' | 'source' | 'budget' | 'intent' | 'preferredCity' | 'timeline' | 'preApproved' | 'priority' | 'stage' | 'propertyId'>
const blank: LeadDraft = { name: '', email: '', phone: '', source: 'Website', budget: 500000, intent: 'Buy', preferredCity: 'New York', timeline: '1-3 months', preApproved: false, priority: 'Medium', stage: 'New Lead' }

export function LeadDialog({ open, onOpenChange, lead }: { open: boolean; onOpenChange: (v: boolean) => void; lead?: Lead }) {
  const user = useCurrentUser()!
  const addLead = useStore((s) => s.addLead)
  const updateLead = useStore((s) => s.updateLead)
  const { properties: props } = useScoped()
  const users = useStore((s) => s.users)
  const moveLead = useStore((s) => s.moveLead)
  const team = (() => { const sc = managedAgentIds(users, user); return users.filter((u) => u.role === 'agent' && (sc === 'all' || sc.includes(u.id))) })()
  const [agentId, setAgentId] = useState(lead?.agentId ?? (user.role === 'agent' ? user.id : team[0]?.id ?? ''))
  const [d, setD] = useState<LeadDraft>(lead ?? blank)
  const [err, setErr] = useState<Record<string, string>>({})
  const set = (p: Partial<LeadDraft>) => setD((x) => ({ ...x, ...p }))
  const save = () => {
    const e: Record<string, string> = {}
    if (d.name.trim().length < 2) e.name = 'Enter a name'
    if (!/^\S+@\S+\.\S+$/.test(d.email)) e.email = 'Enter a valid email'
    if (d.phone && !/^\(\d{3}\) \d{3}-\d{4}$/.test(d.phone)) e.phone = 'Use (555) 555-5555'
    if (!(d.budget > 0)) e.budget = 'Enter a budget'
    setErr(e)
    if (Object.keys(e).length) return
    const score = scoreLead({ budget: d.budget, timeline: d.timeline, preApproved: d.preApproved, source: d.source, intent: d.intent, engagement: lead ? lead.communications.length * 2 + lead.notes.length : 2, hasPhone: !!d.phone }).score
    if (lead) {
      const { stage, ...rest } = d
      if (!report(updateLead(lead.id, { ...rest, score }))) return
      if (stage !== lead.stage && !report(moveLead(lead.id, stage))) return
    } else {
      if (!report(addLead({ ...d, stage: 'New Lead', score, agentId }), 'Lead created', `Initial score ${score}/100 · first-contact task created`)) return
    }
    onOpenChange(false)
    if (!lead) setD(blank)
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={lead ? 'Edit lead' : 'New lead'} size="lg" footer={<><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button onClick={save}>{lead ? 'Save changes' : 'Create lead'}</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" error={err.name}><Input value={d.name} onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label="Email" error={err.email}><Input value={d.email} onChange={(e) => set({ email: e.target.value })} /></Field>
        <Field label="Phone" error={err.phone}><Input value={d.phone} onChange={(e) => set({ phone: formatPhone(e.target.value) })} placeholder="(555) 555-5555" /></Field>
        <Field label="Lead source"><Select value={d.source} onChange={(e) => set({ source: e.target.value as Lead['source'] })}>{['Website', 'Zillow Referral', 'Open House', 'Referral', 'Social Media', 'AI Assistant', 'Walk-in'].map((s) => <option key={s}>{s}</option>)}</Select></Field>
        <Field label="Intent"><Select value={d.intent} onChange={(e) => set({ intent: e.target.value as Lead['intent'] })}><option>Buy</option><option>Rent</option></Select></Field>
        <Field label={d.intent === 'Rent' ? 'Monthly budget (USD)' : 'Budget (USD)'} error={err.budget}><Input type="number" value={d.budget} onChange={(e) => set({ budget: +e.target.value })} /></Field>
        <Field label="Preferred city"><Input value={d.preferredCity} onChange={(e) => set({ preferredCity: e.target.value })} /></Field>
        <Field label="Timeline"><Select value={d.timeline} onChange={(e) => set({ timeline: e.target.value as Lead['timeline'] })}>{['Immediately', '1-3 months', '3-6 months', '6+ months'].map((s) => <option key={s}>{s}</option>)}</Select></Field>
        <Field label="Priority"><Select value={d.priority} onChange={(e) => set({ priority: e.target.value as Priority })}><option>High</option><option>Medium</option><option>Low</option></Select></Field>
        {lead ? (
          <Field label="Stage" hint="Forward one stage at a time"><Select value={d.stage} onChange={(e) => set({ stage: e.target.value as LeadStage })}>{allowedLeadStages(lead.stage).map((s) => <option key={s}>{s}</option>)}</Select></Field>
        ) : (
          <Field label="Assigned agent" hint={team.length > 1 ? 'Brokers can assign to team members' : undefined}><Select value={agentId} onChange={(e) => setAgentId(e.target.value)} disabled={team.length <= 1}>{team.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>
        )}
        <Field label="Property of interest" className="sm:col-span-2"><Select value={d.propertyId ?? ''} onChange={(e) => set({ propertyId: e.target.value || undefined })}><option value="">None</option>{props.map((p) => <option key={p.id} value={p.id}>{p.title} · {p.city}</option>)}</Select></Field>
        <div className="sm:col-span-2"><Checkbox id="preapp" label="Mortgage pre-approved" checked={d.preApproved} onChange={(v) => set({ preApproved: v })} /></div>
      </div>
    </Dialog>
  )
}

/* ============ LEADS LIST ============ */
export function Leads() {
  const leads = useMyLeads()
  const del = useStore((s) => s.deleteLead)
  const moveLead = useStore((s) => s.moveLead)
  const updateLead = useStore((s) => s.updateLead)
  const users = useStore((s) => s.users)
  const me = useCurrentUser()!
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [stage, setStage] = useState('')
  const [prio, setPrio] = useState('')
  const [source, setSource] = useState('')
  const [sort, setSort] = useState<'score' | 'recent' | 'budget'>('score')
  const [open, setOpen] = useState(false)
  const [edit, setEdit] = useState<Lead | undefined>()
  const [delId, setDelId] = useState<string | null>(null)
  const list = leads
    .filter((l) => (!q || (l.name + l.email + l.preferredCity).toLowerCase().includes(q.toLowerCase())) && (!stage || l.stage === stage) && (!prio || l.priority === prio) && (!source || l.source === source))
    .sort((a, b) => (sort === 'score' ? b.score - a.score : sort === 'budget' ? b.budget - a.budget : b.updatedAt.localeCompare(a.updatedAt)))
  return (
    <div>
      <PageHeader eyebrow="CRM" title="Leads" description="Create, edit, score and route leads. Scores come from the transparent Lead Qualification model." actions={<Button onClick={() => { setEdit(undefined); setOpen(true) }}><Plus /> New lead</Button>} />
      <Card className="mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2"><Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email, city" className="pl-9" aria-label="Search leads" /></div>
        <Select value={stage} onChange={(e) => setStage(e.target.value)} aria-label="Stage"><option value="">All stages</option>{LEAD_STAGES.map((s) => <option key={s}>{s}</option>)}</Select>
        <Select value={prio} onChange={(e) => setPrio(e.target.value)} aria-label="Priority"><option value="">All priorities</option><option>High</option><option>Medium</option><option>Low</option></Select>
        <Select value={source} onChange={(e) => setSource(e.target.value)} aria-label="Source"><option value="">All sources</option>{[...new Set(leads.map((l) => l.source))].map((s) => <option key={s}>{s}</option>)}</Select>
      </Card>
      <div className="mb-3 flex items-center justify-between"><p className="text-sm text-muted">{list.length} leads</p><Segmented value={sort} onChange={setSort} options={[{ value: 'score', label: 'Score' }, { value: 'recent', label: 'Recent' }, { value: 'budget', label: 'Budget' }]} /></div>
      <Card>
        {list.length === 0 ? <EmptyState icon={Users} title="No leads match" /> : (
          <Table>
            <thead><tr><Th>Lead</Th>{(me.isBroker && me.teamAccess) || me.role === 'admin' ? <Th>Agent</Th> : null}<Th>Source</Th><Th>Budget</Th><Th>Stage</Th><Th>Priority</Th><Th>Score</Th><Th className="text-right">Actions</Th></tr></thead>
            <tbody>
              {list.map((l) => (
                <tr key={l.id} className="cursor-pointer hover:bg-[var(--surface-2)]" onClick={() => nav(`/dashboard/leads/${l.id}`)}>
                  <Td><div className="flex items-center gap-3"><Avatar name={l.name} size={34} /><div><p className="font-semibold">{l.name}</p><p className="text-xs text-muted">{l.intent} · {l.preferredCity} · {timeAgo(l.updatedAt)}</p></div></div></Td>
                  {(me.isBroker && me.teamAccess) || me.role === 'admin' ? <Td className="text-xs">{users.find((u) => u.id === l.agentId)?.name.split(' ')[0]}</Td> : null}
                  <Td className="text-xs">{l.source}</Td>
                  <Td className="font-semibold">{l.intent === 'Rent' ? `${formatUSD(l.budget)}/mo` : formatCompactUSD(l.budget)}</Td>
                  <Td onClick={(e) => e.stopPropagation()}><Select value={l.stage} onChange={(e) => report(moveLead(l.id, e.target.value as LeadStage))} className="h-8 w-40 text-xs" aria-label="Stage">{allowedLeadStages(l.stage).map((s) => <option key={s}>{s}</option>)}</Select></Td>
                  <Td onClick={(e) => e.stopPropagation()}><Select value={l.priority} onChange={(e) => report(updateLead(l.id, { priority: e.target.value as Priority }), 'Priority updated')} className="h-8 w-28 text-xs" aria-label="Priority"><option>High</option><option>Medium</option><option>Low</option></Select></Td>
                  <Td><div className="flex w-24 items-center gap-2"><Progress value={l.score} tone={l.score >= 75 ? 'teal' : 'gold'} /><span className="text-xs font-bold">{l.score}</span></div></Td>
                  <Td className="text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                    <Button size="icon-sm" variant="ghost" onClick={() => { setEdit(l); setOpen(true) }} aria-label="Edit lead"><Edit3 /></Button>
                    <Button size="icon-sm" variant="ghost" onClick={() => setDelId(l.id)} aria-label="Delete lead"><Trash2 /></Button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      <LeadDialog key={edit?.id ?? 'new'} open={open} onOpenChange={setOpen} lead={edit} />
      <ConfirmDialog open={!!delId} onOpenChange={(v) => !v && setDelId(null)} title="Delete lead?" description="The lead, its notes and related follow-ups will be removed." danger confirmLabel="Delete" onConfirm={() => { report(del(delId!)) }} />
    </div>
  )
}

/* ============ PIPELINE (Kanban) ============ */
const stageColor: Record<LeadStage, string> = { 'New Lead': 'bg-sky-500', Contacted: 'bg-navy-400', Qualified: 'bg-teal-500', 'Property Viewing': 'bg-violet-500', Offer: 'bg-gold-400', Negotiation: 'bg-amber-500', Closed: 'bg-emerald-500' }

export function Pipeline() {
  const leads = useMyLeads()
  const moveLead = useStore((s) => s.moveLead)
  const [dragId, setDragId] = useState<string | null>(null)
  const [over, setOver] = useState<LeadStage | null>(null)
  const [open, setOpen] = useState(false)
  const drop = (stage: LeadStage) => {
    if (dragId) {
      const l = leads.find((x) => x.id === dragId)
      if (l && l.stage !== stage) report(moveLead(dragId, stage))
    }
    setDragId(null); setOver(null)
  }
  const step = (l: Lead, dir: 1 | -1) => {
    const i = LEAD_STAGES.indexOf(l.stage) + dir
    if (i < 0 || i >= LEAD_STAGES.length) return
    report(moveLead(l.id, LEAD_STAGES[i]))
  }
  return (
    <div>
      <PageHeader eyebrow="CRM" title="Pipeline" description="Drag cards to the next stage, or use the arrow controls (keyboard & touch friendly). Leads advance one stage at a time: New Lead → Contacted → Qualified → Property Viewing → Offer → Negotiation → Closed. Columns a dragged card can't enter are dimmed." actions={<Button onClick={() => setOpen(true)}><Plus /> New lead</Button>} />
      <div className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-4 scrollbar-thin sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        {LEAD_STAGES.map((stage) => {
          const items = leads.filter((l) => l.stage === stage).sort((a, b) => b.score - a.score)
          const value = items.reduce((s, l) => s + (l.intent === 'Buy' ? l.closedValue ?? l.budget : 0), 0)
          return (
            <div
              key={stage}
              onDragOver={(e) => { const l = leads.find((x) => x.id === dragId); if (l && !canMoveLead(l.stage, stage)) return; e.preventDefault(); setOver(stage) }}
              onDragLeave={() => setOver((o) => (o === stage ? null : o))}
              onDrop={() => drop(stage)}
              className={cn('flex w-[272px] shrink-0 flex-col rounded-2xl border border-line surface-2 transition', over === stage && 'border-gold-400 ring-4 ring-gold-400/15', (() => { const l = leads.find((x) => x.id === dragId); return l && l.stage !== stage && !canMoveLead(l.stage, stage) ? 'opacity-40' : '' })())}
              aria-label={`${stage} column`}
            >
              <div className="flex items-center justify-between px-3.5 pt-3.5 pb-2">
                <p className="flex items-center gap-2 text-[13px] font-bold"><span className={cn('size-2 rounded-full', stageColor[stage])} />{stage}<span className="rounded-full surface px-1.5 text-[11px] text-muted">{items.length}</span></p>
                <span className="text-[11px] font-semibold text-muted">{value ? formatCompactUSD(value) : ''}</span>
              </div>
              <div className="flex min-h-[200px] flex-1 flex-col gap-2 p-2">
                <AnimatePresence>
                  {items.map((l) => (
                    <motion.div key={l.id} layout layoutId={l.id} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: dragId === l.id ? 0.4 : 1, scale: 1 }} exit={{ opacity: 0 }}>
                      <div draggable onDragStart={() => setDragId(l.id)} onDragEnd={() => { setDragId(null); setOver(null) }} className="card cursor-grab p-3 active:cursor-grabbing">
                        <div className="flex items-start gap-2">
                          <GripVertical className="mt-0.5 size-4 shrink-0 text-muted/60" />
                          <div className="min-w-0 flex-1">
                            <Link to={`/dashboard/leads/${l.id}`} className="block truncate text-sm font-bold hover:text-gold-600">{l.name}</Link>
                            <p className="truncate text-[11px] text-muted">{l.intent === 'Rent' ? `${formatUSD(l.budget)}/mo` : formatCompactUSD(l.budget)} · {l.preferredCity} · {l.source}</p>
                          </div>
                          <StatusBadge status={l.priority} />
                        </div>
                        <div className="mt-2.5 flex items-center gap-2"><Progress value={l.score} tone={l.score >= 75 ? 'teal' : 'gold'} className="h-1.5" /><span className="text-[11px] font-bold">{l.score}</span></div>
                        <div className="mt-2 flex items-center justify-between">
                          <span className="text-[10px] text-muted">{timeAgo(l.updatedAt)}</span>
                          <div className="flex gap-0.5">
                            <button onClick={() => step(l, -1)} disabled={stage === 'New Lead' || stage === 'Closed'} className="grid size-6 place-items-center rounded-md hover:bg-[var(--surface-2)] disabled:opacity-30" aria-label={`Move ${l.name} to previous stage`}><ChevronLeft className="size-3.5" /></button>
                            <button onClick={() => step(l, 1)} disabled={stage === 'Closed'} title={stage === 'Closed' ? 'Closed is final' : undefined} className="grid size-6 place-items-center rounded-md hover:bg-[var(--surface-2)] disabled:opacity-30" aria-label={`Move ${l.name} to next stage`}><ChevronRight className="size-3.5" /></button>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
                {items.length === 0 && <p className="m-auto text-xs text-muted">Drop leads here</p>}
              </div>
            </div>
          )
        })}
      </div>
      <LeadDialog open={open} onOpenChange={setOpen} />
    </div>
  )
}

/* ============ LEAD DETAIL ============ */
export function LeadDetail() {
  const { id } = useParams()
  const lead = useMyLeads().find((l) => l.id === id) // an id from another agent's CRM is simply not found
  const props = useStore((s) => s.properties)
  const followUps = useStore((s) => s.followUps)
  const users = useStore((s) => s.users)
  const me = useCurrentUser()!
  const reassign = useStore((s) => s.reassignLead)
  const { addNote, addComm, moveLead, addFollowUp, toggleFollowUp, updateLead } = {
    addNote: useStore((s) => s.addLeadNote), addComm: useStore((s) => s.addCommunication), moveLead: useStore((s) => s.moveLead),
    addFollowUp: useStore((s) => s.addFollowUp), toggleFollowUp: useStore((s) => s.toggleFollowUp), updateLead: useStore((s) => s.updateLead),
  }
  const [note, setNote] = useState('')
  const [comm, setComm] = useState<{ channel: 'Call' | 'Email' | 'SMS' | 'Meeting'; summary: string }>({ channel: 'Call', summary: '' })
  const [fu, setFu] = useState({ title: '', date: isoDate(addDays(1)), time: '10:00' })
  const [edit, setEdit] = useState(false)
  if (!lead) return <Card><EmptyState title="Lead not found" description="It may have been deleted, or it belongs to another agent." action={<Link to="/dashboard/leads"><Button>All leads</Button></Link>} /></Card>
  const prop = props.find((p) => p.id === lead.propertyId)
  const q = scoreLead({ budget: lead.budget, timeline: lead.timeline, preApproved: lead.preApproved, source: lead.source, intent: lead.intent, engagement: lead.communications.length * 2 + lead.notes.length, hasPhone: !!lead.phone })
  const myFu = followUps.filter((f) => f.leadId === lead.id)
  const icon = { Call: Phone, Email: Mail, SMS: MessageCircle, Meeting: Video }
  return (
    <div>
      <Link to="/dashboard/leads" className="mb-4 flex items-center gap-1 text-sm font-semibold text-muted hover:text-fg"><ArrowLeft className="size-4" /> All leads</Link>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center">
        <Avatar name={lead.name} size={64} />
        <div className="flex-1">
          <h1 className="text-3xl font-semibold">{lead.name}</h1>
          <p className="text-sm text-muted">{lead.email} · {lead.phone || 'no phone'} · added {formatDate(lead.createdAt)}</p>
          <div className="mt-2 flex flex-wrap gap-1.5"><StatusBadge status={lead.stage} /><StatusBadge status={lead.priority} /><Badge>{lead.source}</Badge>{lead.preApproved && <Badge tone="teal">Pre-approved</Badge>}</div>
        </div>
        <div className="flex gap-2">
          <Select value={lead.stage} onChange={(e) => report(moveLead(lead.id, e.target.value as LeadStage))} aria-label="Stage" className="w-44">{allowedLeadStages(lead.stage).map((s) => <option key={s}>{s}</option>)}</Select>
          {((me.isBroker && me.teamAccess) || me.role === 'admin') && (() => { const sc = managedAgentIds(users, me); const team = users.filter((u) => u.role === 'agent' && u.active && (sc === 'all' || sc.includes(u.id))); return <Select value={lead.agentId} onChange={(e) => report(reassign(lead.id, e.target.value))} aria-label="Assigned agent" className="w-44">{team.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select> })()}
          <Button variant="outline" onClick={() => setEdit(true)}><Edit3 /> Edit</Button>
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Notes" />
            <div className="p-5">
              <div className="flex gap-2"><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note…" onKeyDown={(e) => { if (e.key === 'Enter' && report(addNote(lead.id, note))) setNote('') }} /><Button onClick={() => { if (report(addNote(lead.id, note))) setNote('') }}>Add</Button></div>
              <ul className="mt-4 space-y-3">{lead.notes.map((n) => <li key={n.id} className="rounded-xl surface-2 px-4 py-3 text-sm"><p>{n.text}</p><p className="mt-1 text-[11px] text-muted">{n.by} · {formatDateTime(n.at)}</p></li>)}</ul>
            </div>
          </Card>
          <Card>
            <CardHeader title="Communication history" />
            <div className="p-5">
              <div className="flex flex-col gap-2 sm:flex-row">
                <Select value={comm.channel} onChange={(e) => setComm({ ...comm, channel: e.target.value as typeof comm.channel })} className="sm:w-32" aria-label="Channel"><option>Call</option><option>Email</option><option>SMS</option><option>Meeting</option></Select>
                <Input value={comm.summary} onChange={(e) => setComm({ ...comm, summary: e.target.value })} placeholder="Summary of the conversation" />
                <Button onClick={() => { if (report(addComm(lead.id, comm.channel, comm.summary))) setComm({ ...comm, summary: '' }) }}>Log</Button>
              </div>
              <ol className="mt-4 space-y-3">
                {lead.communications.length === 0 && <p className="text-sm text-muted">No communication logged yet.</p>}
                {lead.communications.map((c) => { const I = icon[c.channel]; return <li key={c.id} className="flex gap-3"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-navy-100 text-navy-700 dark:bg-white/5 dark:text-gold-300"><I className="size-4" /></span><div><p className="text-sm">{c.summary}</p><p className="text-[11px] text-muted">{c.channel} · {formatDateTime(c.at)}</p></div></li> })}
              </ol>
            </div>
          </Card>
        </div>
        <div className="space-y-6">
          <Card className="p-5">
            <div className="flex items-center justify-between"><p className="font-bold">Lead score</p><span className="font-display text-3xl font-semibold">{q.score}</span></div>
            <p className="text-sm text-muted">{q.status}</p>
            <div className="mt-4 space-y-2.5">{q.factors.map((f) => <div key={f.label}><div className="flex justify-between text-xs"><span>{f.label}</span><span className="font-bold">{f.points}/{f.max}</span></div><Progress value={(f.points / f.max) * 100} className="mt-1 h-1.5" tone="teal" /></div>)}</div>
            {q.score !== lead.score && <Button size="sm" variant="outline" className="mt-4 w-full" onClick={() => report(updateLead(lead.id, { score: q.score, priority: q.priority }), 'Score refreshed')}>Apply refreshed score ({lead.score} → {q.score})</Button>}
          </Card>
          <Card className="p-5 text-sm">
            <p className="mb-3 font-bold">Requirements</p>
            {[['Intent', lead.intent], ['Budget', lead.intent === 'Rent' ? `${formatUSD(lead.budget)}/mo` : formatUSD(lead.budget)], ['City', lead.preferredCity], ['Timeline', lead.timeline], ['Pre-approved', lead.preApproved ? 'Yes' : 'No']].map(([k, v]) => <div key={k} className="flex justify-between border-b border-line py-1.5 last:border-0"><span className="text-muted">{k}</span><span className="font-semibold">{v}</span></div>)}
            {prop && <Link to={`/property/${prop.id}`} className="mt-3 block rounded-xl surface-2 p-3 text-xs"><span className="text-muted">Interested in</span><br /><b>{prop.title}</b></Link>}
          </Card>
          <Card className="p-5">
            <p className="mb-3 font-bold">Follow-up reminders</p>
            <Input value={fu.title} onChange={(e) => setFu({ ...fu, title: e.target.value })} placeholder="e.g. Send comps for Gold Coast" />
            <div className="mt-2 flex gap-2"><Input type="date" value={fu.date} onChange={(e) => setFu({ ...fu, date: e.target.value })} /><Input type="time" value={fu.time} onChange={(e) => setFu({ ...fu, time: e.target.value })} /></div>
            <Button size="sm" className="mt-2 w-full" onClick={() => { if (report(addFollowUp({ leadId: lead.id, agentId: lead.agentId, title: fu.title, channel: 'Call', dueDate: fu.date, dueTime: fu.time, createdBy: 'manual' }))) setFu({ ...fu, title: '' }) }}><Plus /> Add reminder</Button>
            <ul className="mt-3 space-y-2">{myFu.map((f) => <li key={f.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.done} onChange={() => report(toggleFollowUp(f.id))} className="size-4 accent-[#3f8f86]" aria-label={`Mark ${f.title} done`} /><span className={cn('flex-1', f.done && 'text-muted line-through')}>{f.title}</span><span className="text-[11px] text-muted">{formatDate(f.dueDate)}</span></li>)}</ul>
          </Card>
        </div>
      </div>
      <LeadDialog key={lead.updatedAt} open={edit} onOpenChange={setEdit} lead={lead} />
    </div>
  )
}

/* ============ FOLLOW-UPS ============ */
export function FollowUps() {
  const user = useCurrentUser()!
  const all = useStore((s) => s.followUps)
  const leads = useStore((s) => s.leads)
  const toggle = useStore((s) => s.toggleFollowUp)
  const del = useStore((s) => s.deleteFollowUp)
  const add = useStore((s) => s.addFollowUp)
  const [tab, setTab] = useState<'open' | 'overdue' | 'done'>('open')
  const [open, setOpen] = useState(false)
  const [d, setD] = useState<{ title: string; leadId: string; channel: FollowUp['channel']; date: string; time: string }>({ title: '', leadId: '', channel: 'Call', date: isoDate(addDays(1)), time: '10:00' })
  const today = isoDate(new Date())
  const users = useStore((s) => s.users)
  const sc = managedAgentIds(users, user)
  const mine = all.filter((f) => sc === 'all' || sc.includes(f.agentId))
  const list = mine.filter((f) => (tab === 'done' ? f.done : tab === 'overdue' ? !f.done && f.dueDate < today : !f.done)).sort((a, b) => (a.dueDate + a.dueTime).localeCompare(b.dueDate + b.dueTime))
  return (
    <div>
      <PageHeader eyebrow="CRM" title="Follow-Ups" description="Reminders created manually or by the Follow-Up Agent." actions={<><Segmented value={tab} onChange={setTab} options={[{ value: 'open', label: 'Open' }, { value: 'overdue', label: `Overdue (${mine.filter((f) => !f.done && f.dueDate < today).length})` }, { value: 'done', label: 'Done' }]} /><Button onClick={() => setOpen(true)}><Plus /> Reminder</Button><Link to="/dashboard/ai/agents/followup"><Button variant="gold">Run Follow-Up Agent</Button></Link></>} />
      <Card>
        {list.length === 0 ? <EmptyState icon={ListTodo} title="Nothing here" /> : (
          <ul>
            {list.map((f) => {
              const l = leads.find((x) => x.id === f.leadId)
              const overdue = !f.done && f.dueDate < today
              return (
                <li key={f.id} className="flex items-start gap-3 border-b border-line px-5 py-4 last:border-0">
                  <input type="checkbox" checked={f.done} onChange={() => report(toggle(f.id))} className="mt-1 size-4 accent-[#3f8f86]" aria-label={`Toggle ${f.title}`} />
                  <div className="flex-1">
                    <p className={cn('text-sm font-semibold', f.done && 'text-muted line-through')}>{f.title}</p>
                    <p className="text-xs text-muted">{f.channel} · {l ? <Link to={`/dashboard/leads/${l.id}`} className="underline">{l.name}</Link> : 'No lead'} · due {formatDate(f.dueDate)} {formatTime(f.dueTime)}</p>
                    {f.message && <p className="mt-1.5 rounded-lg surface-2 px-3 py-2 text-xs">{f.message}</p>}
                  </div>
                  <div className="flex items-center gap-2">{overdue && <Badge tone="red">Overdue</Badge>}<Badge tone={f.createdBy === 'manual' ? 'neutral' : 'gold'}>{f.createdBy}</Badge><Button size="icon-sm" variant="ghost" onClick={() => report(del(f.id))} aria-label="Delete"><Trash2 /></Button></div>
                </li>
              )
            })}
          </ul>
        )}
      </Card>
      <Dialog open={open} onOpenChange={setOpen} title="New follow-up reminder" footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={() => { if (report(add({ title: d.title, leadId: d.leadId || undefined, agentId: d.leadId ? leads.find((l) => l.id === d.leadId)?.agentId ?? user.id : user.id, channel: d.channel, dueDate: d.date, dueTime: d.time, createdBy: 'manual' }), 'Reminder created')) { setOpen(false); setD({ ...d, title: '' }) } }}>Create</Button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Title" className="sm:col-span-2"><Input value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} /></Field>
          <Field label="Lead"><Select value={d.leadId} onChange={(e) => setD({ ...d, leadId: e.target.value })}><option value="">None</option>{leads.filter((l) => sc === 'all' || sc.includes(l.agentId)).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select></Field>
          <Field label="Channel"><Select value={d.channel} onChange={(e) => setD({ ...d, channel: e.target.value as FollowUp['channel'] })}><option>Call</option><option>Email</option><option>SMS</option><option>Meeting</option></Select></Field>
          <Field label="Date"><Input type="date" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} /></Field>
          <Field label="Time"><Input type="time" value={d.time} onChange={(e) => setD({ ...d, time: e.target.value })} /></Field>
        </div>
      </Dialog>
    </div>
  )
}

/* ============ CALENDAR ============ */
export function CalendarPage() {
  const { appointments: appts, followUps: fus } = useScoped()
  const props = useStore((s) => s.properties)
  const [cursor, setCursor] = useState(() => { const d = new Date(); d.setDate(1); return d })
  const [sel, setSel] = useState(isoDate(new Date()))
  const myA = appts.filter((a) => a.status !== 'Cancelled' && a.status !== 'Declined')
  const myF = fus.filter((f) => !f.done)
  const start = new Date(cursor); start.setDate(1 - start.getDay())
  const days = Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d })
  const evts = (iso: string) => [...myA.filter((a) => a.date === iso).map((a) => ({ k: a.id, t: a.time, label: props.find((p) => p.id === a.propertyId)?.title ?? 'Viewing', type: 'appt' as const, status: a.status })), ...myF.filter((f) => f.dueDate === iso).map((f) => ({ k: f.id, t: f.dueTime, label: f.title, type: 'fu' as const, status: 'Follow-up' }))].sort((a, b) => a.t.localeCompare(b.t))
  const today = isoDate(new Date())
  return (
    <div>
      <PageHeader eyebrow="Schedule" title="Calendar" description="Viewings and follow-up reminders in one view." actions={<div className="flex items-center gap-2"><Button size="icon" variant="outline" onClick={() => setCursor((c) => new Date(c.getFullYear(), c.getMonth() - 1, 1))} aria-label="Previous month"><ChevronLeft /></Button><p className="w-40 text-center font-bold">{cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</p><Button size="icon" variant="outline" onClick={() => setCursor((c) => new Date(c.getFullYear(), c.getMonth() + 1, 1))} aria-label="Next month"><ChevronRight /></Button><Button variant="outline" onClick={() => { const d = new Date(); d.setDate(1); setCursor(d); setSel(today) }}>Today</Button></div>} />
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <Card className="overflow-hidden">
          <div className="grid grid-cols-7 border-b border-line text-center text-[11px] font-bold text-muted uppercase">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <div key={d} className="py-2">{d}</div>)}</div>
          <div className="grid grid-cols-7">
            {days.map((d) => {
              const iso = isoDate(d)
              const e = evts(iso)
              const inMonth = d.getMonth() === cursor.getMonth()
              return (
                <button key={iso} onClick={() => setSel(iso)} className={cn('min-h-[92px] border-r border-b border-line p-1.5 text-left align-top transition hover:bg-[var(--surface-2)] [&:nth-child(7n)]:border-r-0', !inMonth && 'opacity-40', sel === iso && 'bg-gold-50 dark:bg-gold-500/5')}>
                  <span className={cn('grid size-6 place-items-center rounded-full text-xs font-bold', iso === today && 'bg-navy-900 text-white dark:bg-gold-400 dark:text-navy-950')}>{d.getDate()}</span>
                  <div className="mt-1 space-y-0.5">
                    {e.slice(0, 2).map((x) => <p key={x.k} className={cn('truncate rounded px-1 py-0.5 text-[10px] font-semibold', x.type === 'appt' ? 'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300')}>{formatTime(x.t)} {x.label}</p>)}
                    {e.length > 2 && <p className="px-1 text-[10px] text-muted">+{e.length - 2} more</p>}
                  </div>
                </button>
              )
            })}
          </div>
        </Card>
        <Card>
          <CardHeader title={formatDate(sel)} description={new Date(sel + 'T12:00').toLocaleDateString('en-US', { weekday: 'long' })} />
          <ul className="p-4">
            {evts(sel).length === 0 && <p className="py-8 text-center text-sm text-muted">No events this day.</p>}
            {evts(sel).map((x) => <li key={x.k} className="mb-2 rounded-xl surface-2 p-3"><p className="text-xs font-bold text-muted">{formatTime(x.t)}</p><p className="text-sm font-semibold">{x.label}</p><Badge tone={x.type === 'appt' ? 'violet' : 'amber'} className="mt-1">{x.type === 'appt' ? `Viewing · ${x.status}` : 'Follow-up'}</Badge></li>)}
            <Link to="/dashboard/appointments"><Button variant="outline" size="sm" className="mt-2 w-full">Manage appointments</Button></Link>
          </ul>
        </Card>
      </div>
    </div>
  )
}

/* ============ ANALYTICS ============ */
export function Analytics() {
  const leads = useMyLeads()
  const { managedProperties, offers } = useScoped()
  const active = managedProperties.filter((p) => p.status === 'Active').length
  const closed = leads.filter((l) => l.stage === 'Closed')
  const qualified = leads.filter((l) => LEAD_STAGES.indexOf(l.stage) >= 2).length
  const revenue = closed.reduce((s, l) => s + (l.closedValue ?? 0) * 0.03, 0)
  const conv = leads.length ? Math.round((closed.length / leads.length) * 100) : 0
  const months = Array.from({ length: 6 }, (_, i) => { const d = new Date(); d.setMonth(d.getMonth() - (5 - i)); return d })
  const sameMonth = (iso: string | undefined, m: Date) => !!iso && new Date(iso).getMonth() === m.getMonth() && new Date(iso).getFullYear() === m.getFullYear()
  const monthly = months.map((m) => {
    const closedIn = closed.filter((l) => sameMonth(l.updatedAt, m))
    return {
      month: m.toLocaleDateString('en-US', { month: 'short' }),
      leads: leads.filter((l) => sameMonth(l.createdAt, m)).length,
      closed: closedIn.length,
      revenue: Math.round(closedIn.reduce((s, l) => s + (l.closedValue ?? 0) * 0.03, 0) / 1000),
    }
  })
  const bySource = Object.entries(leads.reduce<Record<string, number>>((a, l) => ((a[l.source] = (a[l.source] ?? 0) + 1), a), {})).map(([name, value]) => ({ name, value }))
  const funnel = LEAD_STAGES.map((s, i) => ({ name: s, value: leads.filter((l) => LEAD_STAGES.indexOf(l.stage) >= i).length, fill: CHART_COLORS[i % CHART_COLORS.length] }))
  return (
    <div>
      <PageHeader eyebrow="Performance" title="Analytics" description="Every figure is computed from your live CRM data. Revenue is estimated as a 3% commission on closed deals." />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Total leads" value={leads.length} icon={Users} />
        <StatCard label="Qualified leads" value={qualified} icon={Target} tone="teal" delay={0.05} />
        <StatCard label="Conversion rate" value={`${conv}%`} icon={TrendingUp} tone="gold" delay={0.1} />
        <StatCard label="Active properties" value={active} icon={BarChart3} tone="violet" delay={0.15} />
        <StatCard label="Closed deals" value={closed.length} icon={CalendarClock} delay={0.2} />
        <StatCard label="Commission revenue" value={formatCompactUSD(revenue)} icon={CircleDollarSign} tone="gold" delay={0.25} delta="3% of closed value" />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card><CardHeader title="Monthly performance" description="Leads vs. closed deals" /><div className="h-72 p-4"><ResponsiveContainer><BarChart data={monthly}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} /><XAxis dataKey="month" tick={{ fontSize: 12, fill: 'var(--muted)' }} axisLine={false} tickLine={false} /><YAxis tick={{ fontSize: 12, fill: 'var(--muted)' }} axisLine={false} tickLine={false} /><Tooltip {...tooltipStyle} cursor={{ fill: 'var(--surface-2)' }} /><Bar dataKey="leads" fill="#22375a" radius={[6, 6, 0, 0]} name="Leads" /><Bar dataKey="closed" fill="#cfa452" radius={[6, 6, 0, 0]} name="Closed" /></BarChart></ResponsiveContainer></div></Card>
        <Card><CardHeader title="Revenue trend" description="Commission, $K" /><div className="h-72 p-4"><ResponsiveContainer><AreaChart data={monthly}><defs><linearGradient id="rev" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3f8f86" stopOpacity={0.35} /><stop offset="1" stopColor="#3f8f86" stopOpacity={0} /></linearGradient></defs><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} /><XAxis dataKey="month" tick={{ fontSize: 12, fill: 'var(--muted)' }} axisLine={false} tickLine={false} /><YAxis tick={{ fontSize: 12, fill: 'var(--muted)' }} axisLine={false} tickLine={false} /><Tooltip {...tooltipStyle} formatter={(v) => [`$${v}K`, 'Revenue']} /><Area type="monotone" dataKey="revenue" stroke="#3f8f86" strokeWidth={2.5} fill="url(#rev)" /></AreaChart></ResponsiveContainer></div></Card>
        <Card><CardHeader title="Lead sources" /><div className="flex h-72 items-center p-4"><ResponsiveContainer width="55%"><PieChart><Pie data={bySource} dataKey="value" nameKey="name" innerRadius={55} outerRadius={95} paddingAngle={3}>{bySource.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}</Pie><Tooltip {...tooltipStyle} /></PieChart></ResponsiveContainer><ul className="flex-1 space-y-1.5 text-sm">{bySource.map((s, i) => <li key={s.name} className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} /><span className="flex-1">{s.name}</span><b>{s.value}</b></li>)}</ul></div></Card>
        <Card><CardHeader title="Pipeline funnel" description={`${offers.length} offer${offers.length === 1 ? '' : 's'} on your properties`} /><div className="h-72 p-4"><ResponsiveContainer><FunnelChart><Tooltip {...tooltipStyle} /><Funnel dataKey="value" data={funnel} isAnimationActive><LabelList position="right" fill="var(--muted)" stroke="none" dataKey="name" fontSize={11} /></Funnel></FunnelChart></ResponsiveContainer></div></Card>
      </div>
    </div>
  )
}
