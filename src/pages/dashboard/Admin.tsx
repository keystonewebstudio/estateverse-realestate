import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Activity, AlertOctagon, Ban, Check, CheckCircle2, ClipboardCheck, Cpu, Download, Eye, FileBarChart, KeyRound, Search, ShieldAlert, Trash2, UserCheck, Users, X } from 'lucide-react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { openHouseOver, STORAGE_KEY, useCurrentUser, useStore } from '@/store/useStore'
import { Button } from '@/components/ui/button'
import { ConfirmDialog, Dialog } from '@/components/ui/dialog'
import { Field, Input, Select, Switch, Textarea } from '@/components/ui/form'
import { Avatar, Badge, Card, CardHeader, DemoBadge, EmptyState, PageHeader, Segmented, StatCard, StatusBadge, Table, Td, Th } from '@/components/ui/misc'
import { SmartImage } from '@/components/ui/SmartImage'
import { CHART_COLORS } from './Agent'
import { ROLE_LABEL } from '@/config/nav'
import { cn, formatCompactUSD, formatDate, formatDateTime, formatNumber, formatUSD, isoDate, priceLabel, timeAgo } from '@/lib/utils'
import type { ListingStatus, Role } from '@/types'
import { report } from '@/lib/feedback'
import { isWorkingAgent, listingTransitions } from '@/lib/permissions'
import { AssignAgentDialog } from '@/components/property/AssignAgentDialog'
import { download as dl, makePDF, toCSV } from '@/lib/export'

const tooltipStyle = { contentStyle: { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, fontSize: 12, color: 'var(--text)' } }

export function UsersAdmin() {
  const users = useStore((s) => s.users)
  const props = useStore((s) => s.properties)
  const leads = useStore((s) => s.leads)
  const toggle = useStore((s) => s.toggleUserActive)
  const setRole = useStore((s) => s.setUserRole)
  const setBroker = useStore((s) => s.setBroker)
  const assignTeam = useStore((s) => s.assignAgentToBroker)
  const decideAgent = useStore((s) => s.decideAgent)
  const setTeamAccess = useStore((s) => s.setTeamAccess)
  const assignSeller = useStore((s) => s.assignAgentToSeller)
  const workingAgents = users.filter(isWorkingAgent)
  const [sellerAssign, setSellerAssign] = useState<{ sellerId: string; agentId: string; existing: boolean } | null>(null)
  const [rejectFor, setRejectFor] = useState<string | null>(null)
  const [rejectNote, setRejectNote] = useState('')
  const pendingAgents = users.filter((u) => u.role === 'agent' && u.approval === 'pending')
  const me = useCurrentUser()!
  const brokers = users.filter((u) => u.isBroker)
  const [params, setParams] = useSearchParams()
  const role = (params.get('role') ?? '') as '' | Role
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<'all' | 'active' | 'inactive'>('all')
  const [view, setView] = useState<string | null>(null)
  const list = users.filter((u) => (!role || u.role === role) && (status === 'all' || (status === 'active' ? u.active : !u.active)) && (!q || (u.name + u.email + u.city).toLowerCase().includes(q.toLowerCase())))
  const viewing = users.find((u) => u.id === view)
  const title = role ? `${ROLE_LABEL[role].split(' /')[0]} Management` : 'User Management'
  return (
    <div>
      <PageHeader eyebrow="Administration" title={title} description="Search and filter accounts, change roles, manage broker teams, and activate or deactivate users. Deactivated users are signed out and can't sign in. Every change is audit-logged." />
      <div className="mb-4 grid gap-3 sm:grid-cols-4">
        {(['buyer', 'seller', 'agent', 'admin'] as Role[]).map((r) => (
          <button key={r} onClick={() => setParams(role === r ? {} : { role: r })} className={cn('card p-4 text-left transition hover:border-gold-300', role === r && 'border-gold-400 ring-2 ring-gold-400/20')}>
            <p className="text-xs font-bold text-muted uppercase">{ROLE_LABEL[r]}</p>
            <p className="font-display text-2xl font-semibold">{users.filter((u) => u.role === r).length}</p>
          </button>
        ))}
      </div>
      {pendingAgents.length > 0 && (
        <Card className="mb-4 border-gold-300">
          <div className="border-b border-line px-5 py-3"><p className="font-bold">Agent license verification ({pendingAgents.length})</p><p className="text-xs text-muted">Check each license with the state real-estate commission, then approve. Agents can't sign in, receive listings or work with buyers until approved.</p></div>
          {pendingAgents.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3 last:border-0">
              <Avatar name={a.name} size={36} />
              <div className="min-w-0 flex-1"><p className="font-semibold">{a.name}</p><p className="text-xs text-muted">{a.email} · {a.phone} · {a.city}, {a.state} · License <b>{a.license}</b> ({a.licenseState}) · registered {formatDate(a.createdAt)}</p></div>
              <Button size="sm" variant="teal" onClick={() => { const r = decideAgent(a.id, true); if (r.ok) toast.success(r.message); else toast.error(r.error) }}><Check /> Approve</Button>
              <Button size="sm" variant="ghost" className="text-red-600" onClick={() => { setRejectFor(a.id); setRejectNote('') }}><X /> Reject</Button>
            </div>
          ))}
        </Card>
      )}
      <Dialog open={!!rejectFor} onOpenChange={(v) => !v && setRejectFor(null)} title="Reject agent registration" description="The applicant is told the reason." footer={<><Button variant="outline" onClick={() => setRejectFor(null)}>Cancel</Button><Button variant="danger" onClick={() => { const r = decideAgent(rejectFor!, false, rejectNote); if (!r.ok) return toast.error(r.error); toast(r.message); setRejectFor(null) }}>Reject</Button></>}>
        <Field label="Reason"><Textarea value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} placeholder="e.g. License number not found in the Florida DBPR database." /></Field>
      </Dialog>
      <Card className="mb-4 flex flex-col gap-3 p-4 sm:flex-row">
        <div className="relative flex-1"><Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email or city" className="pl-9" aria-label="Search users" /></div>
        <Select value={role} onChange={(e) => setParams(e.target.value ? { role: e.target.value } : {})} className="sm:w-48" aria-label="Role"><option value="">All roles</option>{(['buyer', 'seller', 'agent', 'admin'] as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</Select>
        <Segmented value={status} onChange={setStatus} options={[{ value: 'all', label: 'All' }, { value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]} />
      </Card>
      <Card>
        <Table>
          <thead><tr><Th>User</Th><Th>Role</Th><Th>Agent / team</Th><Th>Location</Th><Th>Status</Th><Th className="text-right">Actions</Th></tr></thead>
          <tbody>
            {list.map((u) => (
              <tr key={u.id} className="hover:bg-[var(--surface-2)]">
                <Td><div className="flex items-center gap-3"><Avatar name={u.name} src={u.avatar} size={34} /><div><p className="font-semibold">{u.name}</p><p className="text-xs text-muted">{u.email}</p></div></div></Td>
                <Td>
                  {u.id === me.id ? <Badge tone="violet">{ROLE_LABEL[u.role]}</Badge> : (
                    <Select value={u.role} onChange={(e) => report(setRole(u.id, e.target.value as Role))} className="h-8 w-40 text-xs" aria-label={`Role of ${u.name}`}>
                      {(['buyer', 'seller', 'agent', 'admin'] as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                    </Select>
                  )}
                </Td>
                <Td className="text-xs">
                  {u.role === 'seller' ? (
                    <Select value={u.assignedAgentId ?? ''} onChange={(e) => (e.target.value ? setSellerAssign({ sellerId: u.id, agentId: e.target.value, existing: true }) : report(assignSeller(u.id, null, false)))} className="h-8 w-40 text-xs" aria-label={`Agent for ${u.name}`}>
                      <option value="">No standing agent</option>
                      {u.assignedAgentId && !workingAgents.some((a) => a.id === u.assignedAgentId) && <option value={u.assignedAgentId}>{users.find((a) => a.id === u.assignedAgentId)?.name} (inactive)</option>}
                      {workingAgents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </Select>
                  ) : u.role !== 'agent' ? <span className="text-muted">—</span> : u.isBroker ? (
                    <div className="space-y-1">
                      <div className="flex items-center gap-2"><Badge tone="gold">Managing broker</Badge><button className="text-[11px] font-semibold text-muted underline" onClick={() => report(setBroker(u.id, false))}>remove</button></div>
                      <label className="flex items-center gap-1.5 text-[11px]" title="Lets this broker open and work on the properties and leads of their team members"><input type="checkbox" className="size-3.5 accent-[#b98c3c]" checked={!!u.teamAccess} onChange={(e) => report(setTeamAccess(u.id, e.target.checked))} aria-label={`Team access for ${u.name}`} /> Access to team's records</label>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <Select value={u.brokerId ?? ''} onChange={(e) => report(assignTeam(u.id, e.target.value || null))} className="h-8 w-36 text-xs" aria-label={`Team of ${u.name}`}>
                        <option value="">Independent</option>
                        {brokers.map((b) => <option key={b.id} value={b.id}>{b.name.split(' ')[0]}'s team</option>)}
                      </Select>
                      <button className="text-[11px] font-semibold text-gold-600 underline" onClick={() => report(setBroker(u.id, true))}>make broker</button>
                    </div>
                  )}
                </Td>
                <Td className="text-xs">{u.city}, {u.state}<br /><span className="text-muted">Joined {formatDate(u.createdAt)}</span></Td>
                <Td><div className="flex gap-1"><Badge tone={u.active ? 'green' : 'red'}>{u.active ? 'Active' : 'Inactive'}</Badge>{!u.verified && <Badge tone="amber">Email unverified</Badge>}{u.approval === 'pending' && <Badge tone="amber">License pending</Badge>}{u.approval === 'rejected' && <Badge tone="red">Rejected</Badge>}</div></Td>
                <Td className="text-right whitespace-nowrap">
                  <Button size="icon-sm" variant="ghost" onClick={() => setView(u.id)} aria-label="View user"><Eye /></Button>
                  <Button size="sm" variant={u.active ? 'ghost' : 'teal'} disabled={u.id === me.id} onClick={() => report(toggle(u.id))}>{u.active ? <><Ban /> Deactivate</> : <><UserCheck /> Activate</>}</Button>
                </Td>
              </tr>
            ))}
            {list.length === 0 && <tr><Td colSpan={6}><EmptyState icon={Users} title="No users match" /></Td></tr>}
          </tbody>
        </Table>
      </Card>
      <Dialog open={!!sellerAssign} onOpenChange={(v) => !v && setSellerAssign(null)} title="Assign agent to seller"
        footer={<><Button variant="outline" onClick={() => setSellerAssign(null)}>Cancel</Button><Button onClick={() => { if (report(assignSeller(sellerAssign!.sellerId, sellerAssign!.agentId, sellerAssign!.existing))) setSellerAssign(null) }}><UserCheck /> Assign</Button></>}>
        {sellerAssign && (() => {
          const n = props.filter((p) => p.sellerId === sellerAssign.sellerId && p.status !== 'Sold' && p.agentId !== sellerAssign.agentId).length
          return (
            <div className="space-y-3 text-sm">
              <p><b>{users.find((u) => u.id === sellerAssign.agentId)?.name}</b> becomes the agent for <b>{users.find((u) => u.id === sellerAssign.sellerId)?.name}</b>. Every new listing this seller submits goes to them automatically.</p>
              {n > 0 && <label className="flex items-start gap-2"><input type="checkbox" className="mt-0.5 size-4 accent-[#b98c3c]" checked={sellerAssign.existing} onChange={(e) => setSellerAssign({ ...sellerAssign, existing: e.target.checked })} /> Also move their {n} current {n === 1 ? 'property' : 'properties'} to this agent (previous agents lose access)</label>}
              <p className="text-xs text-muted">To assign a single property, use Property Management.</p>
            </div>
          )
        })()}
      </Dialog>
      <Dialog open={!!viewing} onOpenChange={(v) => !v && setView(null)} title={viewing?.name ?? ''} description={viewing ? `${ROLE_LABEL[viewing.role]} · ${viewing.email}` : ''}>
        {viewing && (
          <div className="space-y-2 text-sm">
            {[['Phone', viewing.phone], ['Location', `${viewing.city}, ${viewing.state}`], ['Joined', formatDate(viewing.createdAt)], ['Verified', viewing.verified ? 'Yes' : 'No'], ['Listings (seller/agent)', props.filter((p) => p.sellerId === viewing.id || p.agentId === viewing.id).length], ['CRM leads', leads.filter((l) => l.agentId === viewing.id).length], ...(viewing.license ? [['License', viewing.license]] : [])].map(([k, v]) => <div key={k as string} className="flex justify-between border-b border-line py-2"><span className="text-muted">{k}</span><span className="font-semibold">{v}</span></div>)}
          </div>
        )}
      </Dialog>
    </div>
  )
}

export function PropertiesAdmin({ approvalsOnly }: { approvalsOnly?: boolean }) {
  const props = useStore((s) => s.properties)
  const users = useStore((s) => s.users)
  const setStatus = useStore((s) => s.setPropertyStatus)
  const del = useStore((s) => s.deleteProperty)
  const approve = useStore((s) => s.approveListing)
  const me = useCurrentUser()!
  const requireApproval = useStore((s) => s.config.requireListingApproval)
  const [q, setQ] = useState('')
  const [st, setSt] = useState<'' | ListingStatus>(approvalsOnly ? 'Under Review' : '')
  const [rejectId, setRejectId] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [delId, setDelId] = useState<string | null>(null)
  const [agentFilter, setAgentFilter] = useState('')
  const [assignId, setAssignId] = useState<string | null>(null)
  const [picked, setPicked] = useState<Record<string, string>>({})
  const agents = users.filter(isWorkingAgent)
  const okAgent = (id?: string) => agents.some((a) => a.id === id)
  /** Agent preselected for approval: already assigned → asked for by the seller → nobody. */
  const choice = (p: (typeof props)[number]) => picked[p.id] ?? [p.agentId, p.preferredAgentId].find(okAgent) ?? ''
  const needsAgent = props.filter((p) => p.status !== 'Sold' && !okAgent(p.agentId)).length
  const list = props.filter((p) => (!st || p.status === st) && (!agentFilter || (agentFilter === 'none' ? p.status !== 'Sold' && !okAgent(p.agentId) : p.agentId === agentFilter)) && (!q || (p.title + p.city + p.zip).toLowerCase().includes(q.toLowerCase())))
  return (
    <div>
      <PageHeader eyebrow="Content" title={approvalsOnly ? 'Listing Approvals' : 'Property Management'} description={approvalsOnly ? 'Assign an agent to each submitted listing, then publish it. Only the assigned agent gets access to the property.' : 'All listings and their assigned agents. Assign or reassign agents, change status, or remove listings.'} />
      {!approvalsOnly && (
        <Card className="mb-4 flex flex-col gap-3 p-4 sm:flex-row">
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search title, city or ZIP" className="flex-1" aria-label="Search listings" />
          <Select value={st} onChange={(e) => setSt(e.target.value as ListingStatus)} className="sm:w-48" aria-label="Status"><option value="">All statuses</option>{['Active', 'Pending', 'Under Review', 'Sold', 'Rented', 'Draft', 'Rejected'].map((s) => <option key={s}>{s}</option>)}</Select>
          <Select value={agentFilter} onChange={(e) => setAgentFilter(e.target.value)} className="sm:w-56" aria-label="Agent filter"><option value="">All agents</option><option value="none">Needs an agent ({needsAgent})</option>{agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select>
        </Card>
      )}
      {list.length === 0 ? <Card><EmptyState icon={ClipboardCheck} title={approvalsOnly ? 'No listings awaiting approval' : 'No listings'} description={approvalsOnly ? 'Listings appear here when a seller submits them.' : undefined} /></Card> : approvalsOnly ? (
        <div className="grid gap-4 md:grid-cols-2">
          {list.map((p) => (
            <Card key={p.id} className="overflow-hidden">
              <SmartImage src={p.images[0]} alt={p.title} className="h-44" />
              <div className="p-5">
                <div className="flex items-start justify-between gap-2"><Link to={`/property/${p.id}`} className="font-bold hover:text-gold-600">{p.title}</Link><StatusBadge status={p.status} /></div>
                <p className="text-xs text-muted">{p.address}, {p.city}, {p.state} {p.zip}</p>
                <p className="mt-2 text-sm"><b>{priceLabel(p.price, p.listingType)}</b> · {p.beds} bd · {p.baths} ba · {formatNumber(p.sqft)} sq ft</p>
                <p className="mt-1 text-xs text-muted">Seller: {users.find((u) => u.id === p.sellerId)?.name} · Submitted {timeAgo(p.submittedAt ?? p.createdAt)}</p>
                <p className="mt-2 line-clamp-2 text-sm text-muted">{p.description}</p>
                <Field label="Assigned agent" htmlFor={`agent-${p.id}`} hint={p.preferredAgentId && !p.agentId ? `Seller asked for ${users.find((u) => u.id === p.preferredAgentId)?.name}` : undefined} className="mt-3">
                  <Select id={`agent-${p.id}`} value={choice(p)} onChange={(e) => setPicked({ ...picked, [p.id]: e.target.value })}><option value="">Choose an agent…</option>{agents.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.city}, {a.state}</option>)}</Select>
                </Field>
                <div className="mt-4 flex gap-2"><Button variant="teal" className="flex-1" disabled={!choice(p)} onClick={() => report(approve(p.id, choice(p)))}><Check /> Approve</Button><Button variant="outline" className="flex-1 text-red-600" onClick={() => { setRejectId(p.id); setReason('') }}><X /> Reject</Button></div>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <Table>
            <thead><tr><Th>Listing</Th><Th>Price</Th><Th>Seller</Th><Th>Assigned agent</Th><Th>Views</Th><Th>Status</Th><Th className="text-right">Actions</Th></tr></thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} className="hover:bg-[var(--surface-2)]">
                  <Td><div className="flex items-center gap-3"><SmartImage src={p.images[0]} alt="" className="h-10 w-14 shrink-0 rounded-lg" /><div className="min-w-0"><Link to={`/property/${p.id}`} className="block max-w-56 truncate font-semibold hover:text-gold-600">{p.title}</Link><p className="text-xs text-muted">{p.city}, {p.state} {p.zip}</p></div></div></Td>
                  <Td className="font-semibold">{priceLabel(p.price, p.listingType)}</Td>
                  <Td className="text-xs">{users.find((u) => u.id === p.sellerId)?.name}</Td>
                  <Td className="text-xs whitespace-nowrap">{p.agentId ? <span className="font-semibold">{users.find((u) => u.id === p.agentId)?.name ?? 'Former user'}{!okAgent(p.agentId) && <Badge tone="red" className="ml-1">Inactive</Badge>}</span> : <Badge tone="amber">Unassigned</Badge>}{p.status !== 'Sold' && <button className="ml-2 font-semibold text-gold-700 underline dark:text-gold-300" onClick={() => setAssignId(p.id)} aria-label={`${p.agentId ? 'Reassign' : 'Assign'} agent for ${p.title}`}>{p.agentId ? 'Reassign' : 'Assign'}</button>}</Td>
                  <Td>{formatNumber(p.views)}</Td>
                  <Td><Select value="" onChange={(e) => { const v = e.target.value as ListingStatus; if (!v) return; if (v === 'Rejected') { setRejectId(p.id); setReason('') } else if (v === 'Active' && !okAgent(p.agentId)) { toast.error('Assign a verified agent first.'); setAssignId(p.id) } else report(setStatus(p.id, v)) }} className="h-8 w-40 text-xs" aria-label={`Change status of ${p.title}`}><option value="">{p.status}</option>{listingTransitions(users, me, p, requireApproval).map((s) => <option key={s} value={s}>→ {s}</option>)}</Select></Td>
                  <Td className="text-right"><Button size="icon-sm" variant="ghost" onClick={() => setDelId(p.id)} aria-label="Delete listing"><Trash2 /></Button></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
      <Dialog open={!!rejectId} onOpenChange={(v) => !v && setRejectId(null)} title="Reject listing" description="The seller will be notified with your reason." footer={<><Button variant="outline" onClick={() => setRejectId(null)}>Cancel</Button><Button variant="danger" onClick={() => { if (report(setStatus(rejectId!, 'Rejected', reason), 'Listing rejected; seller notified')) setRejectId(null) }}>Reject listing</Button></>}>
        <Field label="Reason (required)"><Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Photos are low quality; missing HOA details." /></Field>
      </Dialog>
      <AssignAgentDialog property={props.find((p) => p.id === assignId) ?? null} onClose={() => setAssignId(null)} />
      <ConfirmDialog open={!!delId} onOpenChange={(v) => !v && setDelId(null)} title="Delete listing?" description="Permanently removes the listing and closes its open viewings, offers and applications. Listings with a completed sale or lease can't be deleted." danger confirmLabel="Delete" onConfirm={() => { report(del(delId!)) }} />
    </div>
  )
}

export function Security() {
  const logs = useStore((s) => s.auditLogs)
  const logins = useStore((s) => s.logins)
  const users = useStore((s) => s.users)
  const docs = useStore((s) => s.documents)
  const failed = logins.filter((l) => !l.success)
  const alerts = logs.filter((l) => l.severity !== 'info')
  const changed = docs.filter((d) => d.status === 'Changed')
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); return d })
  const series = days.map((d) => ({ day: d.toLocaleDateString('en-US', { weekday: 'short' }), ok: logins.filter((l) => l.success && new Date(l.at).toDateString() === d.toDateString()).length, failed: logins.filter((l) => !l.success && new Date(l.at).toDateString() === d.toDateString()).length }))
  return (
    <div>
      <PageHeader eyebrow="Trust & safety" title="Security Monitoring" description="Authentication events, integrity alerts and elevated-severity activity across the demo platform." />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Sign-ins recorded" value={logins.length} icon={KeyRound} />
        <StatCard label="Failed sign-ins" value={failed.length} icon={ShieldAlert} tone="gold" delay={0.05} />
        <StatCard label="Warnings & critical" value={alerts.length} icon={AlertOctagon} tone="violet" delay={0.1} />
        <StatCard label="Integrity mismatches" value={changed.length} icon={Activity} tone="teal" delay={0.15} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Card><CardHeader title="Sign-in activity (7 days)" description="Recorded sign-in attempts in this browser" /><div className="h-64 p-4"><ResponsiveContainer><BarChart data={series}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} /><XAxis dataKey="day" tick={{ fontSize: 12, fill: 'var(--muted)' }} axisLine={false} tickLine={false} /><YAxis allowDecimals={false} tick={{ fontSize: 12, fill: 'var(--muted)' }} axisLine={false} tickLine={false} /><Tooltip {...tooltipStyle} cursor={{ fill: 'var(--surface-2)' }} /><Bar dataKey="ok" stackId="a" fill="#3f8f86" name="Successful" /><Bar dataKey="failed" stackId="a" fill="#dc2626" radius={[6, 6, 0, 0]} name="Failed" /></BarChart></ResponsiveContainer></div></Card>
        <Card>
          <CardHeader title="Security alerts" />
          <ul className="max-h-64 overflow-y-auto scrollbar-thin">
            {alerts.length === 0 && <p className="p-6 text-sm text-muted">No alerts.</p>}
            {alerts.map((a) => <li key={a.id} className="flex gap-3 border-b border-line px-5 py-3 last:border-0"><Badge tone={a.severity === 'critical' ? 'red' : 'amber'}>{a.severity}</Badge><div className="min-w-0"><p className="text-sm font-semibold">{a.action}</p><p className="truncate text-xs text-muted">{a.target} · {timeAgo(a.at)}</p></div></li>)}
          </ul>
        </Card>
      </div>
      <Card className="mt-6">
        <CardHeader title="Recent authentication events" />
        <Table>
          <thead><tr><Th>User</Th><Th>Device</Th><Th>Location</Th><Th>Time</Th><Th>Result</Th></tr></thead>
          <tbody>{logins.slice(0, 12).map((l) => <tr key={l.id}><Td>{users.find((u) => u.id === l.userId)?.email ?? l.userId}</Td><Td className="text-xs">{l.device}</Td><Td className="text-xs">{l.location}</Td><Td className="text-xs">{formatDateTime(l.at)}</Td><Td><Badge tone={l.success ? 'green' : 'red'}>{l.success ? 'Success' : 'Failed'}</Badge></Td></tr>)}</tbody>
        </Table>
      </Card>
    </div>
  )
}

export function ActivityLogs() {
  const logs = useStore((s) => s.auditLogs)
  const [cat, setCat] = useState('')
  const [sev, setSev] = useState('')
  const [q, setQ] = useState('')
  const list = logs.filter((l) => (!cat || l.category === cat) && (!sev || l.severity === sev) && (!q || (l.action + l.target + l.actorName).toLowerCase().includes(q.toLowerCase())))
  const exportCsv = () => {
    dl(`estateverse-activity-${new Date().toISOString().slice(0, 10)}.csv`, toCSV(['Timestamp', 'Actor', 'Action', 'Target', 'Category', 'Severity'], list.map((l) => [formatDateTime(l.at), l.actorName, l.action, l.target, l.category, l.severity])), 'text/csv;charset=utf-8')
    toast.success(`Exported ${list.length} log entries`)
  }
  return (
    <div>
      <PageHeader eyebrow="Audit" title="Activity Logs" description="Every significant action in the app writes an audit entry." actions={<Button variant="outline" onClick={exportCsv}><Download /> Export CSV</Button>} />
      <Card className="mb-4 grid gap-3 p-4 sm:grid-cols-3">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search logs" aria-label="Search logs" />
        <Select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category"><option value="">All categories</option>{['auth', 'property', 'offer', 'appointment', 'document', 'admin', 'ai', 'crm', 'rental', 'message', 'deal'].map((c) => <option key={c}>{c}</option>)}</Select>
        <Select value={sev} onChange={(e) => setSev(e.target.value)} aria-label="Severity"><option value="">All severities</option><option>info</option><option>warning</option><option>critical</option></Select>
      </Card>
      <Card>
        <Table>
          <thead><tr><Th>Time</Th><Th>Actor</Th><Th>Action</Th><Th>Target</Th><Th>Category</Th><Th>Severity</Th></tr></thead>
          <tbody>
            {list.slice(0, 150).map((l) => <tr key={l.id}><Td className="text-xs whitespace-nowrap">{formatDateTime(l.at)}</Td><Td className="text-xs font-semibold">{l.actorName}</Td><Td>{l.action}</Td><Td className="max-w-64 truncate text-xs text-muted">{l.target}</Td><Td><Badge>{l.category}</Badge></Td><Td><Badge tone={l.severity === 'critical' ? 'red' : l.severity === 'warning' ? 'amber' : 'neutral'}>{l.severity}</Badge></Td></tr>)}
            {list.length === 0 && <tr><Td colSpan={6}><EmptyState title="No matching log entries" /></Td></tr>}
          </tbody>
        </Table>
      </Card>
    </div>
  )
}

export function Reports() {
  const props = useStore((s) => s.properties)
  const users = useStore((s) => s.users)
  const offers = useStore((s) => s.offers)
  const byCity = Object.entries(props.reduce<Record<string, { n: number; v: number }>>((a, p) => { if (p.listingType === 'sale') { a[p.city] = a[p.city] ?? { n: 0, v: 0 }; a[p.city].n++; a[p.city].v += p.price / p.sqft } return a }, {})).map(([city, x]) => ({ city, ppsf: Math.round(x.v / x.n), listings: x.n })).sort((a, b) => b.ppsf - a.ppsf)
  const byType = Object.entries(props.reduce<Record<string, number>>((a, p) => ((a[p.category] = (a[p.category] ?? 0) + 1), a), {})).map(([name, value]) => ({ name, value }))
  // cumulative accounts and listings at the end of each of the last 8 weeks (from real creation dates)
  const growth = Array.from({ length: 8 }, (_, i) => {
    const end = new Date(); end.setDate(end.getDate() - (7 - i) * 7); end.setHours(23, 59, 59)
    return { week: end.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), users: users.filter((u) => new Date(u.createdAt) <= end).length, listings: props.filter((p) => new Date(p.createdAt) <= end).length }
  })
  const accepted = offers.filter((o) => o.status === 'Accepted')
  return (
    <div>
      <PageHeader eyebrow="Insights" title="Reports" description="Platform-level analytics computed from the live records, plus filtered CSV/PDF exports." />
      <ExportBuilder />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Total listing value" value={formatCompactUSD(props.filter((p) => p.listingType === 'sale').reduce((s, p) => s + p.price, 0))} icon={FileBarChart} />
        <StatCard label="Median sale price" value={formatCompactUSD([...props.filter((p) => p.listingType === 'sale')].sort((a, b) => a.price - b.price)[Math.floor(props.filter((p) => p.listingType === 'sale').length / 2)]?.price ?? 0)} icon={Activity} tone="gold" delay={0.05} />
        <StatCard label="Accepted offer value" value={formatCompactUSD(accepted.reduce((s, o) => s + o.amount, 0))} icon={CheckCircle2} tone="teal" delay={0.1} />
        <StatCard label="Avg. rent" value={formatUSD(props.filter((p) => p.listingType === 'rent').reduce((s, p, _, a) => s + p.price / a.length, 0))} icon={Users} tone="violet" delay={0.15} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card><CardHeader title="Average price per sq ft by city" description="Sale listings" /><div className="h-80 p-4"><ResponsiveContainer><BarChart data={byCity} layout="vertical" margin={{ left: 30 }}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} /><XAxis type="number" tick={{ fontSize: 11, fill: 'var(--muted)' }} axisLine={false} tickLine={false} /><YAxis type="category" dataKey="city" tick={{ fontSize: 11, fill: 'var(--muted)' }} axisLine={false} tickLine={false} width={90} /><Tooltip {...tooltipStyle} formatter={(v) => [`$${v}/sq ft`, 'Avg']} cursor={{ fill: 'var(--surface-2)' }} /><Bar dataKey="ppsf" fill="#cfa452" radius={[0, 6, 6, 0]} /></BarChart></ResponsiveContainer></div></Card>
        <Card><CardHeader title="Inventory by property type" /><div className="flex h-80 items-center p-4"><ResponsiveContainer width="55%"><PieChart><Pie data={byType} dataKey="value" nameKey="name" outerRadius={110} innerRadius={60} paddingAngle={2}>{byType.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}</Pie><Tooltip {...tooltipStyle} /></PieChart></ResponsiveContainer><ul className="flex-1 space-y-2 text-sm">{byType.map((t, i) => <li key={t.name} className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} /><span className="flex-1">{t.name}</span><b>{t.value}</b></li>)}</ul></div></Card>
        <Card className="lg:col-span-2"><CardHeader title="Platform growth" description="Cumulative accounts and listings, week by week" /><div className="h-64 p-4"><ResponsiveContainer><LineChart data={growth}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} /><XAxis dataKey="week" tick={{ fontSize: 12, fill: 'var(--muted)' }} axisLine={false} tickLine={false} /><YAxis tick={{ fontSize: 12, fill: 'var(--muted)' }} axisLine={false} tickLine={false} /><Tooltip {...tooltipStyle} /><Line type="monotone" dataKey="users" stroke="#22375a" strokeWidth={2.5} dot={false} name="Users" /><Line type="monotone" dataKey="listings" stroke="#cfa452" strokeWidth={2.5} dot={false} name="Listings" /></LineChart></ResponsiveContainer></div></Card>
      </div>
    </div>
  )
}

export function AiMonitoring() {
  const runs = useStore((s) => s.agentRuns)
  const cfg = useStore((s) => s.config)
  const update = useStore((s) => s.updateConfig)
  const users = useStore((s) => s.users)
  const agents = ['search', 'qualification', 'valuation', 'appointment', 'followup', 'document', 'recommendation', 'broker'] as const
  const names: Record<string, string> = { search: 'Property Search', qualification: 'Lead Qualification', valuation: 'Property Valuation', appointment: 'Appointment', followup: 'Follow-Up', document: 'Document', recommendation: 'Recommendation', broker: 'Broker' }
  const stats = agents.map((a) => { const r = runs.filter((x) => x.agent === a); return { agent: names[a], key: a, runs: r.length, avg: r.length ? Math.round(r.reduce((s, x) => s + x.durationMs, 0) / r.length) : 0, ok: r.filter((x) => x.success).length } })
  // duration of the 20 most recent real agent executions (oldest → newest)
  const latency = runs.slice(0, 20).reverse().map((r, i) => ({ t: `#${i + 1}`, ms: r.durationMs }))
  return (
    <div>
      <PageHeader eyebrow="Operations" title="AI Service Monitoring" description="Execution telemetry for the eight local demo agents. All agents run deterministically in the browser; no external AI service is connected." actions={<DemoBadge>Local simulated services</DemoBadge>} />
      <Card className="mb-6 flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-center gap-3"><span className={cn('size-3 rounded-full', cfg.aiAgentsEnabled ? 'bg-emerald-500 shadow-[0_0_0_4px] shadow-emerald-500/20' : 'bg-red-500')} /><div><p className="font-bold">AI agents {cfg.aiAgentsEnabled ? 'operational' : 'disabled'}</p><p className="text-xs text-muted">{runs.length} total executions · simulated latency {cfg.demoLatencyMs} ms</p></div></div>
        <div className="flex items-center gap-3"><span className="text-sm">Enable agents</span><Switch checked={cfg.aiAgentsEnabled} onChange={(v) => report(update({ aiAgentsEnabled: v }), `AI agents ${v ? 'enabled' : 'disabled'}`)} label="Enable AI agents" /></div>
      </Card>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.key} className="p-4">
            <div className="flex items-center justify-between"><Cpu className="size-5 text-gold-500" /><Badge tone={cfg.aiAgentsEnabled ? 'green' : 'red'}>{cfg.aiAgentsEnabled ? 'Enabled' : 'Off'}</Badge></div>
            <p className="mt-3 font-bold">{s.agent} Agent</p>
            <div className="mt-2 grid grid-cols-3 text-center text-xs"><div><p className="font-display text-lg font-semibold">{s.runs}</p><p className="text-muted">Runs</p></div><div><p className="font-display text-lg font-semibold">{s.avg || '—'}</p><p className="text-muted">avg ms</p></div><div><p className="font-display text-lg font-semibold">{s.runs ? `${Math.round((s.ok / s.runs) * 100)}%` : '—'}</p><p className="text-muted">Success</p></div></div>
          </Card>
        ))}
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card><CardHeader title="Execution time of recent runs (ms)" description={latency.length ? undefined : "No agent runs yet"} /><div className="h-56 p-4"><ResponsiveContainer><AreaChart data={latency}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} /><XAxis dataKey="t" tick={{ fontSize: 11, fill: 'var(--muted)' }} axisLine={false} tickLine={false} /><YAxis tick={{ fontSize: 11, fill: 'var(--muted)' }} axisLine={false} tickLine={false} /><Tooltip {...tooltipStyle} /><Area type="monotone" dataKey="ms" stroke="#22375a" fill="#22375a" fillOpacity={0.12} strokeWidth={2} /></AreaChart></ResponsiveContainer></div></Card>
        <Card>
          <CardHeader title="Recent executions" />
          <ul className="max-h-56 overflow-y-auto scrollbar-thin">
            {runs.length === 0 && <p className="p-6 text-sm text-muted">No agent runs yet. Open the <Link to="/dashboard/ai/agents" className="underline">AI Agents Center</Link> to run one.</p>}
            {runs.slice(0, 20).map((r) => <li key={r.id} className="flex items-center justify-between gap-3 border-b border-line px-5 py-2.5 text-sm last:border-0"><div className="min-w-0"><p className="font-semibold">{names[r.agent]} Agent</p><p className="truncate text-xs text-muted">{users.find((u) => u.id === r.userId)?.name} · {r.summary}</p></div><div className="text-right text-xs text-muted"><p>{r.durationMs} ms</p><p>{timeAgo(r.at)}</p></div></li>)}
          </ul>
        </Card>
      </div>
    </div>
  )
}

export function SystemConfig() {
  const cfg = useStore((s) => s.config)
  const update = useStore((s) => s.updateConfig)
  const resetDemo = useStore((s) => s.resetDemo)
  const users = useStore((s) => s.users)
  const imported = useStore((s) => s.properties.some((p) => p.id.startsWith('p_s')))
  const importStarter = useStore((s) => s.importStarterListings)
  const sellers = users.filter((u) => u.role === 'seller' && u.active)
  const agents = users.filter(isWorkingAgent)
  const [sellerId, setSellerId] = useState('')
  const [agentId, setAgentId] = useState('')
  const [confirm, setConfirm] = useState(false)
  const storage = useMemo(() => { try { return (localStorage.getItem(STORAGE_KEY) ?? '').length } catch { return 0 } }, [cfg, users])
  const toggles: { k: keyof typeof cfg; label: string; desc: string }[] = [
    { k: 'allowRegistrations', label: 'Allow new registrations', desc: 'When off, the registration form is blocked.' },
    { k: 'requireListingApproval', label: 'Require listing approval', desc: 'New listings wait for approval. When off, a listing goes live as soon as it has an assigned agent.' },
    { k: 'aiAgentsEnabled', label: 'Enable AI agents', desc: 'Disabling blocks all eight agents in the Agents Center.' },
    { k: 'maintenanceBanner', label: 'Show maintenance banner', desc: 'Displays a banner on the public website.' },
  ]
  return (
    <div>
      <PageHeader eyebrow="System" title="System Configuration" description="Platform settings. Changes take effect immediately across all roles." />
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          {toggles.map((t) => (
            <div key={t.k} className="flex items-center justify-between gap-4 border-b border-line px-5 py-4 last:border-0">
              <div><p className="font-semibold">{t.label}</p><p className="text-xs text-muted">{t.desc}</p></div>
              <Switch checked={cfg[t.k] as boolean} onChange={(v) => report(update({ [t.k]: v }), `${t.label}: ${v ? 'on' : 'off'}`)} label={t.label} />
            </div>
          ))}
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label="Max upload size (MB)"><Input key={`mu${cfg.maxUploadMb}`} type="number" min={1} max={25} defaultValue={cfg.maxUploadMb} onBlur={(e) => { const v = Math.max(1, Math.min(25, Math.round(+e.target.value || 1))); if (v !== cfg.maxUploadMb) report(update({ maxUploadMb: v }), `Upload limit set to ${v} MB`) }} /></Field>
            <Field label="Simulated AI latency (ms)"><Input key={`lat${cfg.demoLatencyMs}`} type="number" min={100} max={4000} step={100} defaultValue={cfg.demoLatencyMs} onBlur={(e) => { const v = Math.max(100, Math.min(4000, Math.round(+e.target.value || 100))); if (v !== cfg.demoLatencyMs) report(update({ demoLatencyMs: v }), `Latency set to ${v} ms`) }} /></Field>
          </div>
        </Card>
        <div className="space-y-6">
          <Card className="p-5">
            <p className="font-bold">Starter listings (optional)</p>
            <p className="mt-1 text-sm text-muted">Instead of typing every listing by hand, import 18 realistic US listings (14 for sale, 4 rentals, 12 metros) owned by one seller and handled by one verified agent. They are published immediately.</p>
            {imported ? <p className="mt-3 text-sm font-semibold text-teal-700 dark:text-teal-300">Starter listings already imported.</p> : sellers.length === 0 || agents.length === 0 ? (
              <p className="mt-3 rounded-xl surface-2 p-3 text-xs">Needs at least one <b>Seller/Landlord</b> account and one <b>verified Agent</b>. Create them first: {agents.length === 0 ? 'no verified agent yet' : 'no seller yet'}.</p>
            ) : (
              <div className="mt-3 space-y-2">
                <Select value={sellerId} onChange={(e) => setSellerId(e.target.value)} aria-label="Owner"><option value="">Owner (Seller/Landlord)…</option>{sellers.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select>
                <Select value={agentId} onChange={(e) => setAgentId(e.target.value)} aria-label="Listing agent"><option value="">Listing agent…</option>{agents.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select>
                <Button className="w-full" disabled={!sellerId || !agentId} onClick={() => report(importStarter(sellerId, agentId))}>Import 18 listings</Button>
              </div>
            )}
          </Card>
          <Card className="p-5">
            <p className="font-bold">Platform data</p>
            <p className="mt-1 text-sm text-muted">Everything is stored in this browser's localStorage under <code>{STORAGE_KEY}</code>.</p>
            <p className="mt-3 text-sm">Storage used: <b>{(storage / 1024).toFixed(1)} KB</b> · {users.length} account(s)</p>
            <Button variant="danger" className="mt-4 w-full" onClick={() => setConfirm(true)}>Erase everything (fresh start)</Button>
          </Card>
        </div>
      </div>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Erase all data?" description="Deletes every account (except the administrator), listing, lead, offer, deal, document and message, returning EstateVerse to a fresh installation. This cannot be undone." danger confirmLabel="Erase everything" onConfirm={() => { report(resetDemo(), 'All data erased: fresh installation') }} />
    </div>
  )
}

/* ---------------- filtered data export ---------------- */
type Dataset = 'listings' | 'assignments' | 'viewings' | 'offers' | 'rentals' | 'open houses' | 'leads' | 'users'
export function ExportBuilder() {
  const props = useStore((s) => s.properties)
  const offers = useStore((s) => s.offers)
  const leads = useStore((s) => s.leads)
  const users = useStore((s) => s.users)
  const audit = useStore((s) => s.audit)
  const { assignments, appointments, leases, openHouses } = { assignments: useStore((s) => s.assignments), appointments: useStore((s) => s.appointments), leases: useStore((s) => s.leases), openHouses: useStore((s) => s.openHouses) }
  const [ds, setDs] = useState<Dataset>('listings')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [city, setCity] = useState('')
  const [status, setStatus] = useState('')
  const [type, setType] = useState('')
  const day = (iso: string) => (iso.length === 10 ? iso : isoDate(new Date(iso))) // local calendar day, same as shown on screen
  const inRange = (iso: string) => (!from || day(iso) >= from) && (!to || day(iso) <= to)
  const cities = [...new Set(props.map((p) => p.city))].sort()
  const name = (id: string) => users.find((u) => u.id === id)?.name ?? ''
  const title = (id: string) => props.find((p) => p.id === id)?.title ?? ''
  const statusOptions: Record<Dataset, string[]> = {
    listings: ['Draft', 'Under Review', 'Active', 'Pending', 'Sold', 'Rented', 'Rejected'],
    offers: ['Submitted', 'Under Review', 'Countered', 'Accepted', 'Rejected', 'Withdrawn', 'Terminated'],
    assignments: [],
    viewings: ['Requested', 'Confirmed', 'Rescheduled', 'Declined', 'Cancelled', 'Completed'],
    rentals: ['Active', 'Upcoming', 'Ended', 'Terminated'],
    'open houses': ['Scheduled', 'Finished', 'Cancelled'],
    leads: ['New Lead', 'Contacted', 'Qualified', 'Property Viewing', 'Offer', 'Negotiation', 'Closed'],
    users: ['active', 'inactive'],
  }
  const data = useMemo(() => {
    if (ds === 'listings') {
      const rows = props.filter((p) => inRange(p.createdAt) && (!city || p.city === city) && (!status || p.status === status) && (!type || p.listingType === type))
      return { headers: ['ID', 'Title', 'City', 'State', 'ZIP', 'Type', 'Category', 'Price (USD)', 'Beds', 'Baths', 'Sq Ft', 'Status', 'Agent', 'Listed'], rows: rows.map((p) => [p.id, p.title, p.city, p.state, p.zip, p.listingType, p.category, p.price, p.beds, p.baths, p.sqft, p.status, p.agentId ? name(p.agentId) : 'Unassigned', formatDate(p.createdAt)]) }
    }
    const inCity = (id: string) => !city || props.find((x) => x.id === id)?.city === city
    const isType = (id: string) => !type || props.find((x) => x.id === id)?.listingType === type
    if (ds === 'assignments') {
      const rows = assignments.filter((a) => inRange(a.at) && inCity(a.propertyId) && isType(a.propertyId))
      return { headers: ['Property', 'Seller', 'From', 'To', 'Changed by', 'When', 'Note'], rows: rows.map((a) => [a.propertyTitle, name(a.sellerId), a.fromAgentId ? name(a.fromAgentId) : 'Unassigned', a.toAgentId ? name(a.toAgentId) : 'Unassigned', a.byName, formatDateTime(a.at), a.note ?? '']) }
    }
    if (ds === 'viewings') {
      const rows = appointments.filter((a) => inRange(a.date) && inCity(a.propertyId) && isType(a.propertyId) && (!status || a.status === status))
      return { headers: ['ID', 'Property', 'Buyer', 'Agent', 'Date', 'Time', 'Status'], rows: rows.map((a) => [a.id, title(a.propertyId), name(a.buyerId), name(a.agentId), formatDate(a.date), a.time, a.status]) }
    }
    if (ds === 'rentals') {
      const rows = leases.filter((l) => inRange(l.startDate) && inCity(l.propertyId) && (!status || l.status === status))
      return { headers: ['ID', 'Property', 'Landlord', 'Tenant', 'Start', 'End', 'Rent (USD)', 'Deposit (USD)', 'Status'], rows: rows.map((l) => [l.id, title(l.propertyId), name(l.landlordId), name(l.tenantId), formatDate(l.startDate), formatDate(l.endDate), l.monthlyRent, l.deposit, l.status]) }
    }
    if (ds === 'open houses') {
      const st = (o: (typeof openHouses)[number]) => (o.cancelled ? 'Cancelled' : openHouseOver(o) ? 'Finished' : 'Scheduled')
      const rows = openHouses.filter((o) => inRange(o.date) && inCity(o.propertyId) && (!status || st(o) === status))
      return { headers: ['ID', 'Property', 'Host', 'Date', 'Start', 'End', 'Registered', 'Capacity', 'Attended', 'Status'], rows: rows.map((o) => [o.id, title(o.propertyId), name(o.hostId), formatDate(o.date), o.start, o.end, o.attendees.length, o.capacity, o.attended?.length ?? '', st(o)]) }
    }
    if (ds === 'offers') {
      const rows = offers.filter((o) => { const p = props.find((x) => x.id === o.propertyId); return inRange(o.createdAt) && (!city || p?.city === city) && (!status || o.status === status) })
      return { headers: ['ID', 'Property', 'Buyer', 'Seller', 'Offer (USD)', 'Counter (USD)', 'Status', 'Submitted'], rows: rows.map((o) => [o.id, title(o.propertyId), name(o.buyerId), name(o.sellerId), o.amount, o.counterAmount ?? '', o.status, formatDate(o.createdAt)]) }
    }
    if (ds === 'leads') {
      const rows = leads.filter((l) => inRange(l.createdAt) && (!city || l.preferredCity === city) && (!status || l.stage === status) && (!type || (type === 'rent' ? l.intent === 'Rent' : l.intent === 'Buy')))
      return { headers: ['ID', 'Name', 'Email', 'Source', 'Intent', 'Budget (USD)', 'City', 'Stage', 'Score', 'Agent', 'Created'], rows: rows.map((l) => [l.id, l.name, l.email, l.source, l.intent, l.budget, l.preferredCity, l.stage, l.score, name(l.agentId), formatDate(l.createdAt)]) }
    }
    const rows = users.filter((u) => inRange(u.createdAt) && (!city || u.city === city) && (!status || (status === 'active' ? u.active : !u.active)))
    return { headers: ['ID', 'Name', 'Email', 'Role', 'City', 'State', 'Status', 'Joined'], rows: rows.map((u) => [u.id, u.name, u.email, ROLE_LABEL[u.role], u.city, u.state, u.active ? 'Active' : 'Inactive', formatDate(u.createdAt)]) }
  }, [ds, props, offers, leads, users, assignments, appointments, leases, openHouses, from, to, city, status, type]) // eslint-disable-line react-hooks/exhaustive-deps
  const filterText = [from && `from ${from}`, to && `to ${to}`, city, status, type && (type === 'rent' ? 'rent' : 'sale')].filter(Boolean).join(', ') || 'no filters'
  const stamp = new Date().toISOString().slice(0, 10)
  const exportCsv = () => { dl(`estateverse-${ds.replace(' ', '-')}-${stamp}.csv`, toCSV(data.headers, data.rows), 'text/csv;charset=utf-8'); audit('Exported CSV', `${ds} (${data.rows.length} rows; ${filterText})`, 'admin'); toast.success(`Exported ${data.rows.length} ${ds} to CSV`) }
  const exportPdf = () => { dl(`estateverse-${ds.replace(' ', '-')}-${stamp}.pdf`, makePDF(`EstateVerse ${ds[0].toUpperCase()}${ds.slice(1)} Report`, `${data.rows.length} records | filters: ${filterText} | generated ${formatDateTime(new Date().toISOString())}`, data.headers, data.rows), 'application/pdf'); audit('Exported PDF', `${ds} (${data.rows.length} rows; ${filterText})`, 'admin'); toast.success(`Exported ${data.rows.length} ${ds} to PDF`) }
  return (
    <Card className="mb-6">
      <CardHeader title="Data export" description="Choose a dataset and filters; the preview, CSV and PDF all use exactly the same filtered rows." />
      <div className="grid gap-3 p-5 sm:grid-cols-3 lg:grid-cols-6">
        <Field label="Dataset"><Select value={ds} onChange={(e) => { setDs(e.target.value as Dataset); setStatus(''); setType('') }} aria-label="Dataset"><option value="listings">Listings</option><option value="assignments">Agent assignments</option><option value="viewings">Viewings</option><option value="rentals">Leases</option><option value="open houses">Open houses</option><option value="offers">Offers</option><option value="leads">Leads</option><option value="users">Users</option></Select></Field>
        <Field label="From"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" /></Field>
        <Field label="To"><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" /></Field>
        <Field label="City"><Select value={city} onChange={(e) => setCity(e.target.value)} aria-label="City filter"><option value="">All cities</option>{cities.map((c) => <option key={c}>{c}</option>)}</Select></Field>
        <Field label={ds === 'leads' ? 'Stage' : 'Status'}><Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status filter"><option value="">All</option>{statusOptions[ds].map((x) => <option key={x}>{x}</option>)}</Select></Field>
        {['listings', 'leads', 'assignments', 'viewings'].includes(ds) ? <Field label="Sale / rent"><Select value={type} onChange={(e) => setType(e.target.value)} aria-label="Sale or rent filter"><option value="">Both</option><option value="sale">Sale</option><option value="rent">Rent</option></Select></Field> : <div />}
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-line px-5 py-3">
        <p className="mr-auto text-sm"><b>{data.rows.length}</b> matching {ds}</p>
        <Button variant="outline" size="sm" onClick={exportCsv} disabled={!data.rows.length}><Download /> CSV</Button>
        <Button variant="outline" size="sm" onClick={exportPdf}><Download /> PDF</Button>
      </div>
      <div className="max-h-64 overflow-auto border-t border-line scrollbar-thin">
        <table className="w-full text-left text-xs"><thead className="sticky top-0 surface"><tr>{data.headers.map((h) => <th key={h} className="px-3 py-2 font-bold whitespace-nowrap text-muted">{h}</th>)}</tr></thead>
          <tbody>{data.rows.slice(0, 50).map((r, i) => <tr key={i} className="border-t border-line">{r.map((c, j) => <td key={j} className="px-3 py-1.5 whitespace-nowrap">{typeof c === 'number' && data.headers[j].includes('USD') ? formatUSD(c) : String(c)}</td>)}</tr>)}</tbody></table>
        {data.rows.length > 50 && <p className="px-3 py-2 text-xs text-muted">Showing 50 of {data.rows.length}; exports include all rows.</p>}
      </div>
    </Card>
  )
}
