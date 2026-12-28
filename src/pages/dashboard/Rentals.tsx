import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Building2, CheckCircle2, ClipboardList, FileSignature, Home, KeyRound, Plus, Receipt, Wrench, XCircle } from 'lucide-react'
import { useCurrentUser, useStore } from '@/store/useStore'
import { useDb, useScoped } from '@/store/useScoped'
import { clientBuyerIds } from '@/lib/scope'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDialog, Dialog } from '@/components/ui/dialog'
import { Field, Input, Select, Textarea } from '@/components/ui/form'
import { Avatar, Badge, Card, CardHeader, EmptyState, PageHeader, Segmented, StatCard, Table, Td, Th } from '@/components/ui/misc'
import { SmartImage } from '@/components/ui/SmartImage'
import { report } from '@/lib/feedback'
import { addDays, cn, formatDate, formatDateTime, formatUSD, isoDate } from '@/lib/utils'
import type { Lease, MaintenanceRequest, MaintenanceStatus, RentPayment } from '@/types'

const rentTone = (s: RentPayment['status']) => (s === 'Paid' ? 'green' : s === 'Late' ? 'red' : 'amber')
const mTone = (s: MaintenanceStatus) => (s === 'Resolved' ? 'green' : s === 'In Progress' ? 'blue' : 'amber')
const leaseTone = (s: Lease['status']) => (s === 'Active' ? 'green' : s === 'Upcoming' ? 'blue' : 'neutral')

function useSyncRent() {
  const sync = useStore((s) => s.syncRentSchedule)
  useEffect(() => { sync() }, [sync])
}

function RentLedger({ payments, canPay, payLabel }: { payments: RentPayment[]; canPay: boolean; payLabel: string }) {
  const record = useStore((s) => s.recordRentPayment)
  const [method, setMethod] = useState('ACH transfer')
  const [payId, setPayId] = useState<string | null>(null)
  const sorted = [...payments].sort((a, b) => b.dueDate.localeCompare(a.dueDate))
  return (
    <>
      <Table>
        <thead><tr><Th>Period</Th><Th>Due</Th><Th>Amount</Th><Th>Status</Th><Th>Paid</Th><Th className="text-right">Action</Th></tr></thead>
        <tbody>
          {sorted.map((p) => (
            <tr key={p.id}>
              <Td className="font-semibold">{p.period}</Td>
              <Td className="text-xs">{formatDate(p.dueDate)}</Td>
              <Td>{formatUSD(p.amount)}</Td>
              <Td><Badge tone={rentTone(p.status)}>{p.status}</Badge></Td>
              <Td className="text-xs">{p.paidDate ? `${formatDate(p.paidDate)} · ${p.method}` : '—'}</Td>
              <Td className="text-right">{p.status !== 'Paid' && canPay && <Button size="sm" variant="outline" onClick={() => setPayId(p.id)}>{payLabel}</Button>}</Td>
            </tr>
          ))}
          {sorted.length === 0 && <tr><Td colSpan={6} className="text-center text-sm text-muted">No rent records yet; the first record appears when the lease starts.</Td></tr>}
        </tbody>
      </Table>
      <Dialog open={!!payId} onOpenChange={(v) => !v && setPayId(null)} title={payLabel} description="Simulated: no money is moved and no payment provider is contacted."
        footer={<><Button variant="outline" onClick={() => setPayId(null)}>Cancel</Button><Button onClick={() => { if (report(record(payId!, method))) setPayId(null) }}>Confirm</Button></>}>
        <Field label="Payment method"><Select value={method} onChange={(e) => setMethod(e.target.value)}><option>ACH transfer</option><option>Check</option><option>Zelle</option><option>Money order</option></Select></Field>
      </Dialog>
    </>
  )
}

function MaintenanceList({ items, landlord }: { items: MaintenanceRequest[]; landlord: boolean }) {
  const update = useStore((s) => s.updateMaintenance)
  const props = useStore((s) => s.properties)
  const users = useStore((s) => s.users)
  const [edit, setEdit] = useState<MaintenanceRequest | null>(null)
  const [status, setStatus] = useState<MaintenanceStatus>('In Progress')
  const [note, setNote] = useState('')
  if (!items.length) return <EmptyState icon={Wrench} title="No maintenance requests" />
  return (
    <>
      <ul>
        {items.map((m) => (
          <li key={m.id} className="border-b border-line px-5 py-4 last:border-0">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-bold">{m.title} <Badge tone={m.priority === 'Urgent' ? 'red' : m.priority === 'Medium' ? 'amber' : 'neutral'}>{m.priority}</Badge></p>
                <p className="text-xs text-muted">{m.category} · {props.find((p) => p.id === m.propertyId)?.title} · {landlord ? `Tenant: ${users.find((u) => u.id === m.tenantId)?.name}` : ''} · opened {formatDate(m.createdAt)}</p>
                <p className="mt-1 text-sm">{m.description}</p>
              </div>
              <div className="flex items-center gap-2"><Badge tone={mTone(m.status)}>{m.status}</Badge>{landlord && m.status !== 'Resolved' && <Button size="sm" variant="outline" onClick={() => { setEdit(m); setStatus(m.status === 'Open' ? 'In Progress' : 'Resolved'); setNote('') }}>Update</Button>}</div>
            </div>
            <ol className="mt-2 space-y-1 border-l-2 border-line pl-3 text-xs">
              {m.updates.map((u) => <li key={u.id}><b>{u.status}</b> · {u.by} · {formatDateTime(u.at)}: <span className="text-muted">{u.note}</span></li>)}
            </ol>
          </li>
        ))}
      </ul>
      <Dialog open={!!edit} onOpenChange={(v) => !v && setEdit(null)} title="Update maintenance request" description={edit?.title}
        footer={<><Button variant="outline" onClick={() => setEdit(null)}>Cancel</Button><Button onClick={() => { if (report(update(edit!.id, status, note), undefined, 'The tenant was notified.')) setEdit(null) }}>Save update</Button></>}>
        <div className="space-y-4">
          <Field label="New status"><Select value={status} onChange={(e) => setStatus(e.target.value as MaintenanceStatus)}>{edit?.status === 'Open' && <option>In Progress</option>}<option>Resolved</option></Select></Field>
          <Field label="Note to tenant (required)"><Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Plumber scheduled for Friday 9:00 AM" /></Field>
        </div>
      </Dialog>
    </>
  )
}

/* =================== LANDLORD =================== */
export function LandlordRentals() {
  useSyncRent()
  const user = useCurrentUser()!
  const props = useStore((s) => s.properties)
  const users = useStore((s) => s.users)
  const { leases, rentPayments: payments, maintenance: mAll, applications: appsAll, managedProperties } = useScoped()
  const db = useDb()
  const decide = useStore((s) => s.decideApplication)
  const createLease = useStore((s) => s.createLease)
  const endLease = useStore((s) => s.endLease)
  // the tab is in the URL so a notification can open the right one
  const [params, setParams] = useSearchParams()
  const tab = (['rent', 'maintenance', 'applications'].includes(params.get('tab') ?? '') ? params.get('tab') : 'leases') as 'leases' | 'rent' | 'maintenance' | 'applications'
  const setTab = (t: typeof tab) => setParams(t === 'leases' ? {} : { tab: t }, { replace: true })
  const [open, setOpen] = useState(false)
  const [endId, setEndId] = useState<string | null>(null)
  const maint = [...mAll].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const apps = [...appsAll].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  // a lease needs an approved rental that is free now, or rented now with a later start date (renewal)
  const rentals = managedProperties.filter((p) => p.listingType === 'rent' && (p.status === 'Active' || p.status === 'Rented'))
  // suggestions are limited to people already in contact about your rentals; anyone else is entered by exact email
  const clientIds = useMemo(() => clientBuyerIds(db, user), [db, user])
  const tenants = users.filter((u) => u.active && clientIds.has(u.id))
  const [f, setF] = useState({ propertyId: '', tenantEmail: '', startDate: isoDate(addDays(7)), endDate: isoDate(addDays(372)), monthlyRent: '', deposit: '', dueDay: '1' })
  const saveLease = () => {
    const tenant = users.find((u) => u.role === 'buyer' && u.email.toLowerCase() === f.tenantEmail.trim().toLowerCase())
    if (!tenant) return toast.error('No Buyer/Tenant account uses that email. Ask the tenant to register first.')
    if (report(createLease({ propertyId: f.propertyId, tenantId: tenant.id, startDate: f.startDate, endDate: f.endDate, monthlyRent: +f.monthlyRent, deposit: +f.deposit, dueDay: +f.dueDay }))) setOpen(false)
  }
  const collected = payments.filter((p) => p.status === 'Paid' && p.paidDate && p.paidDate.slice(0, 7) === isoDate(new Date()).slice(0, 7)).reduce((s, p) => s + p.amount, 0)
  return (
    <div>
      <PageHeader eyebrow="Property management" title="Rentals" description={user.role === 'agent' ? 'Applications, leases, rent and maintenance for the rentals assigned to you.' : 'Leases, rent ledger, tenant maintenance requests and rental applications for your rental properties.'} actions={<Button onClick={() => { setF({ ...f, propertyId: rentals[0]?.id ?? '', tenantEmail: '', monthlyRent: String(rentals[0]?.price ?? ''), deposit: String(rentals[0]?.rental?.deposit ?? rentals[0]?.price ?? '') }); setOpen(true) }}><Plus /> New lease</Button>} />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Active leases" value={leases.filter((l) => l.status === 'Active').length} icon={KeyRound} />
        <StatCard label="Rent collected (this month)" value={formatUSD(collected)} icon={Receipt} tone="teal" delay={0.05} />
        <StatCard label="Overdue payments" value={payments.filter((p) => p.status === 'Late').length} icon={XCircle} tone="gold" delay={0.1} />
        <StatCard label="Open maintenance" value={maint.filter((m) => m.status !== 'Resolved').length} icon={Wrench} tone="violet" delay={0.15} />
      </div>
      <div className="my-5"><Segmented value={tab} onChange={setTab} options={[{ value: 'leases', label: 'Leases' }, { value: 'rent', label: 'Rent ledger' }, { value: 'maintenance', label: `Maintenance (${maint.filter((m) => m.status !== 'Resolved').length})` }, { value: 'applications', label: `Applications (${apps.filter((a) => a.status === 'Submitted').length})` }]} /></div>

      {tab === 'leases' && (
        leases.length === 0 ? <Card><EmptyState icon={FileSignature} title="No leases yet" description="Create a lease for one of your rental properties, or approve a rental application." /></Card> : (
          <div className="grid gap-4 lg:grid-cols-2">
            {leases.map((l) => {
              const p = props.find((x) => x.id === l.propertyId)
              const t = users.find((u) => u.id === l.tenantId)
              return (
                <Card key={l.id} className="flex gap-4 p-4">
                  <SmartImage src={p?.images[0]} alt={p?.title ?? ''} className="h-24 w-28 shrink-0 rounded-xl" />
                  <div className="min-w-0 flex-1 text-sm">
                    <div className="flex items-start justify-between gap-2"><Link to={`/property/${l.propertyId}`} className="font-bold hover:underline">{p?.title}</Link><Badge tone={leaseTone(l.status)}>{l.status}</Badge></div>
                    <p className="mt-1 flex items-center gap-2"><Avatar name={t?.name ?? '?'} size={22} /> {t?.name} · {t?.email}</p>
                    <p className="mt-1 text-xs text-muted">{formatDate(l.startDate)} – {formatDate(l.endDate)} · {formatUSD(l.monthlyRent)}/mo · deposit {formatUSD(l.deposit)} · due day {l.dueDay}</p>
                    {user.role !== 'agent' && (l.status === 'Active' || l.status === 'Upcoming') && <Button size="sm" variant="ghost" className="mt-2 text-red-600" onClick={() => setEndId(l.id)}>End lease</Button>}
                  </div>
                </Card>
              )
            })}
          </div>
        )
      )}
      {tab === 'rent' && <Card><CardHeader title="Rent ledger" description="Generated monthly from each lease; payments more than 5 days past due are marked Late." /><RentLedger payments={payments} canPay payLabel="Record payment" /></Card>}
      {tab === 'maintenance' && <Card><MaintenanceList items={maint} landlord /></Card>}
      {tab === 'applications' && (
        apps.length === 0 ? <Card><EmptyState icon={ClipboardList} title="No rental applications" /></Card> : (
          <div className="space-y-3">
            {apps.map((a) => {
              const p = props.find((x) => x.id === a.propertyId)
              const ap = users.find((u) => u.id === a.applicantId)
              const ratio = p ? p.price / a.monthlyIncome : 0
              return (
                <Card key={a.id} className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="text-sm">
                      <p className="font-bold">{ap?.name} → {p?.title}</p>
                      <p className="text-xs text-muted">Income {formatUSD(a.monthlyIncome)}/mo · rent-to-income {(ratio * 100).toFixed(0)}% · {a.occupants} occupant(s) · pets: {a.hasPets ? 'yes' : 'no'} · employer {a.employer || '—'} · move-in {formatDate(a.moveInDate)}</p>
                      {a.message && <p className="mt-1">“{a.message}”</p>}
                    </div>
                    <Badge tone={a.status === 'Approved' ? 'green' : a.status === 'Submitted' ? 'amber' : 'neutral'}>{a.status}</Badge>
                  </div>
                  {a.status === 'Submitted' && <div className="mt-3 flex gap-2"><Button size="sm" variant="teal" onClick={() => report(decide(a.id, true))}><CheckCircle2 /> Approve & create lease</Button><Button size="sm" variant="ghost" className="text-red-600" onClick={() => report(decide(a.id, false))}>Decline</Button></div>}
                </Card>
              )
            })}
          </div>
        )
      )}

      <Dialog open={open} onOpenChange={setOpen} title="Create lease" description="Links a registered tenant to one of your rental properties and starts the rent ledger." size="lg"
        footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={saveLease}>Create lease</Button></>}>
        {rentals.length === 0 ? <p className="text-sm text-muted">No approved rental is available. A rental must be live (or already rented, for a renewal) before a lease can be created.</p> : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Rental property" className="sm:col-span-2"><Select value={f.propertyId} onChange={(e) => { const p = rentals.find((x) => x.id === e.target.value); setF({ ...f, propertyId: e.target.value, monthlyRent: String(p?.price ?? ''), deposit: String(p?.rental?.deposit ?? p?.price ?? '') }) }}>{rentals.map((p) => <option key={p.id} value={p.id}>{p.title} ({p.status})</option>)}</Select></Field>
<Field label="Tenant's account email" hint="Applicants and people who contacted you are suggested" htmlFor="tenant-email" className="sm:col-span-2"><Input id="tenant-email" type="email" list="tenant-emails" value={f.tenantEmail} onChange={(e) => setF({ ...f, tenantEmail: e.target.value })} placeholder="tenant@email.com" /><datalist id="tenant-emails">{tenants.map((t) => <option key={t.id} value={t.email}>{t.name}</option>)}</datalist></Field>
            <Field label="Start date"><Input type="date" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} /></Field>
            <Field label="End date"><Input type="date" value={f.endDate} onChange={(e) => setF({ ...f, endDate: e.target.value })} /></Field>
            <Field label="Monthly rent (USD)"><Input type="number" value={f.monthlyRent} onChange={(e) => setF({ ...f, monthlyRent: e.target.value })} /></Field>
            <Field label="Security deposit (USD)"><Input type="number" value={f.deposit} onChange={(e) => setF({ ...f, deposit: e.target.value })} /></Field>
            <Field label="Rent due day (1–28)"><Input type="number" min={1} max={28} value={f.dueDay} onChange={(e) => setF({ ...f, dueDay: e.target.value })} /></Field>
          </div>
        )}
      </Dialog>
      <ConfirmDialog open={!!endId} onOpenChange={(v) => !v && setEndId(null)} title="End this lease?" description="The lease is marked Terminated, the tenant is notified and the listing returns to Draft so you can re-list it." danger confirmLabel="End lease" onConfirm={() => { report(endLease(endId!)) }} />
    </div>
  )
}

/* =================== TENANT =================== */
export function TenantRental() {
  useSyncRent()
  const user = useCurrentUser()!
  const props = useStore((s) => s.properties)
  const users = useStore((s) => s.users)
  const leases = useStore((s) => s.leases).filter((l) => l.tenantId === user.id)
  const payAll = useStore((s) => s.rentPayments)
  const maint = useStore((s) => s.maintenance).filter((m) => m.tenantId === user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const apps = useStore((s) => s.applications).filter((a) => a.applicantId === user.id)
  const createM = useStore((s) => s.createMaintenance)
  const withdraw = useStore((s) => s.withdrawApplication)
  const active = leases.find((l) => l.status === 'Active') ?? leases.find((l) => l.status === 'Upcoming')
  const payments = useMemo(() => payAll.filter((p) => leases.some((l) => l.id === p.leaseId)), [payAll, leases])
  const [open, setOpen] = useState(false)
  const [m, setM] = useState({ title: '', description: '', category: 'Plumbing' as MaintenanceRequest['category'], priority: 'Medium' as MaintenanceRequest['priority'] })
  const p = props.find((x) => x.id === active?.propertyId)
  const landlord = users.find((u) => u.id === active?.landlordId)
  return (
    <div>
      <PageHeader eyebrow="Tenant" title="My Rental" description="Your lease, rent records, maintenance requests and rental applications." actions={active?.status === 'Active' && <Button onClick={() => setOpen(true)}><Wrench /> New maintenance request</Button>} />
      {!active ? (
        <Card className="mb-6"><EmptyState icon={Home} title="No active lease" description="Apply for a rental from any 'For Rent' listing; once a landlord approves, your lease appears here." action={<Link to="/rent"><Button>Browse rentals</Button></Link>} /></Card>
      ) : (
        <Card className="mb-6 flex flex-col gap-5 p-5 md:flex-row">
          <SmartImage src={p?.images[0]} alt={p?.title ?? ''} className="h-40 w-full shrink-0 rounded-xl md:w-64" />
          <div className="flex-1 text-sm">
            <div className="flex items-start justify-between gap-2"><Link to={`/property/${active.propertyId}`} className="font-display text-2xl font-semibold hover:underline">{p?.title}</Link><Badge tone={leaseTone(active.status)}>{active.status} lease</Badge></div>
            <p className="text-muted">{p?.address}, {p?.city}, {p?.state} {p?.zip}</p>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[['Monthly rent', formatUSD(active.monthlyRent)], ['Deposit', formatUSD(active.deposit)], ['Term', `${formatDate(active.startDate)} – ${formatDate(active.endDate)}`], ['Rent due', `Day ${active.dueDay} of each month`]].map(([k, v]) => <div key={k} className="rounded-xl surface-2 p-3"><p className="text-[11px] text-muted">{k}</p><p className="font-semibold">{v}</p></div>)}
            </div>
            <p className="mt-3 flex items-center gap-2 text-xs text-muted"><Building2 className="size-3.5" /> Landlord: {landlord?.name} · {landlord?.phone}</p>
          </div>
        </Card>
      )}
      <div className="grid gap-6 xl:grid-cols-2">
        <Card><CardHeader title="Rent records" description="'Pay rent' records a simulated payment" /><RentLedger payments={payments} canPay={!!active} payLabel="Pay rent (demo)" /></Card>
        <Card><CardHeader title="Maintenance requests" /><MaintenanceList items={maint} landlord={false} /></Card>
      </div>
      <Card className="mt-6">
        <CardHeader title="Rental applications" />
        {apps.length === 0 ? <p className="p-5 text-sm text-muted">No applications yet.</p> : (
          <ul>{apps.map((a) => { const ap = props.find((x) => x.id === a.propertyId); return <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3 text-sm last:border-0"><div><Link to={`/property/${a.propertyId}`} className="font-semibold hover:underline">{ap?.title}</Link><p className="text-xs text-muted">Submitted {formatDate(a.createdAt)} · move-in {formatDate(a.moveInDate)}</p></div><div className="flex items-center gap-2"><Badge tone={a.status === 'Approved' ? 'green' : a.status === 'Submitted' ? 'amber' : 'neutral'}>{a.status}</Badge>{a.status === 'Submitted' && <Button size="sm" variant="ghost" onClick={() => report(withdraw(a.id))}>Withdraw</Button>}</div></li> })}</ul>
        )}
      </Card>
      <Dialog open={open} onOpenChange={setOpen} title="New maintenance request" description={p?.title}
        footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={() => { if (report(createM(m), 'Request submitted', 'Your landlord was notified.')) { setOpen(false); setM({ ...m, title: '', description: '' }) } }}>Submit request</Button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Title" className="sm:col-span-2"><Input value={m.title} onChange={(e) => setM({ ...m, title: e.target.value })} placeholder="e.g. Bathroom faucet leaking" /></Field>
          <Field label="Category"><Select value={m.category} onChange={(e) => setM({ ...m, category: e.target.value as typeof m.category })}>{['Plumbing', 'Electrical', 'HVAC', 'Appliance', 'Structural', 'Pest Control', 'Other'].map((c) => <option key={c}>{c}</option>)}</Select></Field>
          <Field label="Priority"><Select value={m.priority} onChange={(e) => setM({ ...m, priority: e.target.value as typeof m.priority })}><option>Low</option><option>Medium</option><option>Urgent</option></Select></Field>
          <Field label="Description" className="sm:col-span-2"><Textarea value={m.description} onChange={(e) => setM({ ...m, description: e.target.value })} /></Field>
        </div>
        <p className={cn('mt-3 text-xs text-muted')}>For emergencies (gas leak, fire, flooding) call 911 or your utility provider first.</p>
      </Dialog>
    </div>
  )
}
