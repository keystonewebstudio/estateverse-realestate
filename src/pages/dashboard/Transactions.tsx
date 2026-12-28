import { useMemo, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'sonner'
import { ArrowRightLeft, Ban, Bell, CalendarDays, CalendarX2, Check, CheckCheck, Clock, Eye, HandCoins, History, MapPin, RefreshCw, Trash2, X } from 'lucide-react'
import { describeTerms, useCurrentUser, useStore } from '@/store/useStore'
import { useScoped } from '@/store/useScoped'
import { Button } from '@/components/ui/button'
import { Dialog, ConfirmDialog } from '@/components/ui/dialog'
import { Field, Input, Textarea } from '@/components/ui/form'
import { Avatar, Badge, Card, EmptyState, PageHeader, Segmented, StatusBadge } from '@/components/ui/misc'
import { SmartImage } from '@/components/ui/SmartImage'
import { SlotPicker } from '@/components/property/ActionDialogs'
import { cn, formatDate, formatDateTime, formatPhone, formatTime, formatUSD, isoDate, timeAgo } from '@/lib/utils'
import type { Appointment, Notification, Offer } from '@/types'
import { report } from '@/lib/feedback'
import { canDecideOffer, canSetAppointmentStatus } from '@/lib/permissions'

/* =================== APPOINTMENTS =================== */
export function Appointments() {
  const user = useCurrentUser()!
  const { appointments: all } = useScoped()
  const props = useStore((s) => s.properties)
  const users = useStore((s) => s.users)
  const setStatus = useStore((s) => s.setAppointmentStatus)
  const reschedule = useStore((s) => s.rescheduleAppointment)
  const [tab, setTab] = useState<'upcoming' | 'past' | 'all'>('upcoming')
  const [resch, setResch] = useState<Appointment | null>(null)
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [cancelId, setCancelId] = useState<string | null>(null)
  const today = isoDate(new Date())

  const mine = useMemo(() => {
    const closed = (a: Appointment) => ['Cancelled', 'Completed', 'Declined'].includes(a.status)
    return all
      .filter((a) => (tab === 'all' ? true : tab === 'upcoming' ? a.date >= today && !closed(a) : a.date < today || closed(a)))
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time) * (tab === 'past' ? -1 : 1))
  }, [all, tab, today])

  const can = (a: Appointment, to: Appointment['status']) => canSetAppointmentStatus(users, user, a, to, props.find((p) => p.id === a.propertyId))
  const doResch = () => {
    if (!resch || !date || !time) return toast.error('Pick a new date and time.')
    if (report(reschedule(resch.id, date, time), 'Appointment rescheduled', `${formatDate(date)} at ${formatTime(time)}`)) setResch(null)
  }
  return (
    <div>
      <PageHeader eyebrow="Viewings" title="Appointments" description="Request, confirm, reschedule or cancel property viewings. Double-booking the same agent and time slot is prevented." actions={<Segmented value={tab} onChange={setTab} options={[{ value: 'upcoming', label: 'Upcoming' }, { value: 'past', label: 'Past' }, { value: 'all', label: 'All' }]} />} />
      {mine.length === 0 ? (
        <Card><EmptyState icon={CalendarDays} title={`No ${tab} appointments`} description={user.role === 'buyer' ? 'Request a viewing from any property page.' : 'Viewing requests from buyers will appear here.'} action={user.role === 'buyer' ? <Link to="/dashboard/discover"><Button>Discover properties</Button></Link> : undefined} /></Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <AnimatePresence>
            {mine.map((a) => {
              const p = props.find((x) => x.id === a.propertyId)
              const buyer = users.find((u) => u.id === a.buyerId)
              const agent = users.find((u) => u.id === a.agentId)
              const active = a.status === 'Requested' || a.status === 'Confirmed' || a.status === 'Rescheduled'
              const party = user.role === 'buyer' ? `Agent: ${agent?.name}` : `Buyer: ${buyer?.name}`
              return (
                <motion.div key={a.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  <Card className="flex gap-4 p-4">
                    <div className="flex w-16 shrink-0 flex-col items-center justify-center rounded-xl bg-navy-900 py-2 text-white dark:bg-white/5">
                      <span className="text-[10px] font-bold text-gold-300 uppercase">{new Date(a.date + 'T12:00').toLocaleDateString('en-US', { month: 'short' })}</span>
                      <span className="font-display text-2xl font-semibold">{new Date(a.date + 'T12:00').getDate()}</span>
                      <span className="text-[10px] text-white/60">{new Date(a.date + 'T12:00').toLocaleDateString('en-US', { weekday: 'short' })}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <Link to={`/property/${a.propertyId}`} className="truncate font-bold hover:text-gold-600">{p?.title ?? 'Removed property'}</Link>
                        <StatusBadge status={a.status} />
                      </div>
                      <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted"><MapPin className="size-3" /> {p ? `${p.address}, ${p.city}, ${p.state}` : '—'}</p>
                      <p className="mt-1.5 flex flex-wrap items-center gap-x-3 text-xs"><span className="flex items-center gap-1 font-semibold"><Clock className="size-3 text-gold-500" />{formatDate(a.date)} · {formatTime(a.time)}</span><span className="text-muted">{party}</span></p>
                      {a.note && <p className="mt-1.5 line-clamp-2 rounded-lg surface-2 px-2.5 py-1.5 text-xs text-muted">“{a.note}”</p>}
                      {active && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {can(a, 'Confirmed') && <Button size="sm" variant="teal" onClick={() => report(setStatus(a.id, 'Confirmed'), 'Viewing confirmed; buyer notified')}><Check /> Confirm</Button>}
                          {can(a, 'Declined') && <Button size="sm" variant="ghost" className="text-red-600" onClick={() => report(setStatus(a.id, 'Declined'), 'Viewing declined; buyer notified')}><Ban /> Decline</Button>}
                          {can(a, 'Completed') && a.date <= today && <Button size="sm" variant="outline" onClick={() => report(setStatus(a.id, 'Completed'), 'Marked as completed')}><CheckCheck /> Complete</Button>}
                          {can(a, 'Rescheduled') && <Button size="sm" variant="outline" onClick={() => { setResch(a); setDate(''); setTime('') }}><RefreshCw /> Reschedule</Button>}
                          {can(a, 'Cancelled') && <Button size="sm" variant="ghost" className="text-red-600" onClick={() => setCancelId(a.id)}><CalendarX2 /> Cancel</Button>}
                        </div>
                      )}
                    </div>
                  </Card>
                </motion.div>
              )
            })}
          </AnimatePresence>
        </div>
      )}
      <Dialog open={!!resch} onOpenChange={(v) => !v && setResch(null)} title="Reschedule viewing" description={resch ? `Currently ${formatDate(resch.date)} at ${formatTime(resch.time)}` : ''} size="lg" footer={<><Button variant="outline" onClick={() => setResch(null)}>Cancel</Button><Button onClick={doResch} disabled={!date || !time}>Confirm new time</Button></>}>
        {resch && <SlotPicker agentId={resch.agentId} date={date} setDate={setDate} time={time} setTime={setTime} ignoreId={resch.id} />}
      </Dialog>
      <ConfirmDialog open={!!cancelId} onOpenChange={(v) => !v && setCancelId(null)} title="Cancel this viewing?" description="The other party will be notified and the time slot will be released." confirmLabel="Cancel viewing" danger onConfirm={() => { report(setStatus(cancelId!, 'Cancelled'), 'Viewing cancelled') }} />
    </div>
  )
}

/* =================== OFFERS =================== */
export function Offers() {
  const user = useCurrentUser()!
  const { offers: all } = useScoped()
  const props = useStore((s) => s.properties)
  const users = useStore((s) => s.users)
  const { review, accept, reject, counter, respond, withdraw } = {
    review: useStore((s) => s.reviewOffer), accept: useStore((s) => s.acceptOffer), reject: useStore((s) => s.rejectOffer),
    counter: useStore((s) => s.counterOffer), respond: useStore((s) => s.buyerRespondCounter), withdraw: useStore((s) => s.withdrawOffer),
  }
  // the tab is in the URL, so the old Negotiations address still opens the right view
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab')
  const filter = tab === 'open' || tab === 'negotiations' || tab === 'closed' ? tab : 'all'
  const setFilter = (t: 'all' | 'open' | 'negotiations' | 'closed') => setParams(t === 'all' ? {} : { tab: t }, { replace: true })
  const [historyOf, setHistoryOf] = useState<Offer | null>(null)
  const [counterOf, setCounterOf] = useState<Offer | null>(null)
  const [cAmt, setCAmt] = useState('')
  const [cMsg, setCMsg] = useState('')

  const mine = useMemo(() => {
    let base = all
    if (filter === 'negotiations') base = base.filter((o) => o.status === 'Countered' || o.status === 'Under Review' || o.history.some((h) => h.action === 'Countered'))
    if (filter === 'open') base = base.filter((o) => ['Submitted', 'Under Review', 'Countered'].includes(o.status))
    if (filter === 'closed') base = base.filter((o) => ['Accepted', 'Rejected', 'Withdrawn', 'Terminated'].includes(o.status))
    return [...base].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }, [all, filter])
  const steps = ['Submitted', 'Under Review', 'Countered', 'Final'] as const
  const stepIdx = (o: Offer) => (o.status === 'Submitted' ? 0 : o.status === 'Under Review' ? 1 : o.status === 'Countered' ? 2 : 3)

  return (
    <div>
      <PageHeader eyebrow="Offers" title={user.role === 'buyer' ? 'My Offers' : 'Offers & Counter-Offers'} description="Workflow: Submitted → Under Review → Countered → Accepted / Rejected. Every action is kept in the negotiation history." actions={<Segmented value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'open', label: 'Open' }, { value: 'negotiations', label: 'Negotiations' }, { value: 'closed', label: 'Closed' }]} />} />
      {mine.length === 0 ? (
        <Card><EmptyState icon={HandCoins} title="No offers here yet" description={user.role === 'buyer' ? 'Open any property and choose "Submit an offer".' : 'Offers on your listings will appear here.'} /></Card>
      ) : (
        <div className="space-y-4">
          {mine.map((o) => {
            const p = props.find((x) => x.id === o.propertyId)
            const buyer = users.find((u) => u.id === o.buyerId)
            const seller = users.find((u) => u.id === o.sellerId)
            const open = ['Submitted', 'Under Review', 'Countered'].includes(o.status)
            const decider = canDecideOffer(users, user, o, p)
            return (
              <motion.div key={o.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <Card className="overflow-hidden">
                  <div className="flex flex-col gap-4 p-4 md:flex-row">
                    <SmartImage src={p?.images[0]} alt={p?.title ?? 'Property'} className="h-28 w-full shrink-0 rounded-xl md:w-40" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <Link to={`/property/${o.propertyId}`} className="font-bold hover:text-gold-600">{p?.title ?? 'Property'}</Link>
                          <p className="text-xs text-muted">List price {p ? formatUSD(p.price) : '—'} · Buyer {buyer?.name} · Seller {seller?.name}</p>
                        </div>
                        <StatusBadge status={o.status} />
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <div><p className="text-[11px] font-bold text-muted uppercase">Offer</p><p className="font-display text-xl font-semibold">{formatUSD(o.amount)}</p></div>
                        <div><p className="text-[11px] font-bold text-muted uppercase">Counter</p><p className="font-display text-xl font-semibold text-violet-600 dark:text-violet-300">{o.counterAmount ? formatUSD(o.counterAmount) : '—'}</p></div>
                        <div><p className="text-[11px] font-bold text-muted uppercase">Submitted</p><p className="text-sm font-semibold">{formatDateTime(o.createdAt)}</p></div>
                        <div><p className="text-[11px] font-bold text-muted uppercase">Updated</p><p className="text-sm font-semibold">{timeAgo(o.updatedAt)}</p></div>
                      </div>
                      <div className="mt-3 flex items-center gap-1" aria-label="Offer progress">
                        {steps.map((s, i) => (
                          <div key={s} className="flex flex-1 items-center gap-1">
                            <span className={cn('h-1.5 flex-1 rounded-full', i <= stepIdx(o) ? (o.status === 'Rejected' || o.status === 'Withdrawn') && i === 3 ? 'bg-red-500' : 'bg-gold-400' : 'surface-2')} />
                          </div>
                        ))}
                      </div>
                      {o.message && <p className="mt-2 text-xs text-muted">“{o.message}”</p>}
                      {o.terms && <p className="mt-2 rounded-lg surface-2 px-3 py-2 text-xs"><b>Terms:</b> {describeTerms(o.terms)}</p>}
                      {o.status === 'Accepted' && <Link to="/dashboard/closings" className="mt-2 inline-block text-xs font-bold text-teal-700 underline dark:text-teal-300">Open closing tracker →</Link>}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 border-t border-line surface-2 px-4 py-3">
                    <Button size="sm" variant="ghost" onClick={() => setHistoryOf(o)}><History /> History ({o.history.length})</Button>
                    <div className="ml-auto flex flex-wrap gap-2">
                      {decider && o.status === 'Submitted' && <Button size="sm" variant="outline" onClick={() => report(review(o.id))}><Eye /> Mark under review</Button>}
                      {decider && (o.status === 'Submitted' || o.status === 'Under Review') && (
                        <>
                          <Button size="sm" variant="outline" onClick={() => { setCounterOf(o); setCAmt(String(Math.round(((o.amount + (p?.price ?? o.amount)) / 2) / 1000) * 1000)); setCMsg('') }}><ArrowRightLeft /> Counter</Button>
                          <Button size="sm" variant="ghost" className="text-red-600" onClick={() => report(reject(o.id))}><X /> Reject</Button>
                          <Button size="sm" variant="teal" onClick={() => report(accept(o.id))}><Check /> Accept</Button>
                        </>
                      )}
                      {o.buyerId === user.id && o.status === 'Countered' && (
                        <>
                          <Button size="sm" variant="ghost" className="text-red-600" onClick={() => report(respond(o.id, false))}>Decline counter</Button>
                          <Button size="sm" variant="teal" onClick={() => report(respond(o.id, true))}><Check /> Accept {formatUSD(o.counterAmount ?? 0)}</Button>
                        </>
                      )}
                      {o.buyerId === user.id && open && <Button size="sm" variant="ghost" onClick={() => report(withdraw(o.id))}>Withdraw</Button>}
                    </div>
                  </div>
                </Card>
              </motion.div>
            )
          })}
        </div>
      )}
      <Dialog open={!!historyOf} onOpenChange={(v) => !v && setHistoryOf(null)} title="Negotiation history" description={historyOf ? props.find((p) => p.id === historyOf.propertyId)?.title : ''}>
        <ol className="relative space-y-5 border-l-2 border-line pl-5">
          {historyOf?.history.map((h) => (
            <li key={h.id} className="relative">
              <span className="absolute top-1 -left-[27px] size-3 rounded-full bg-gold-400 ring-4 ring-[var(--surface)]" />
              <p className="text-sm font-bold">{h.action}{h.amount ? ` · ${formatUSD(h.amount)}` : ''}</p>
              <p className="text-xs text-muted">{h.by} · {formatDateTime(h.at)}</p>
              {h.message && <p className="mt-1 rounded-lg surface-2 px-3 py-2 text-sm">{h.message}</p>}
            </li>
          ))}
        </ol>
      </Dialog>
      <Dialog open={!!counterOf} onOpenChange={(v) => !v && setCounterOf(null)} title="Submit a counter-offer" description={counterOf ? `Buyer offered ${formatUSD(counterOf.amount)}` : ''}
        footer={<><Button variant="outline" onClick={() => setCounterOf(null)}>Cancel</Button><Button onClick={() => {
          if (report(counter(counterOf!.id, +cAmt, cMsg), 'Counter-offer sent; buyer notified')) setCounterOf(null)
        }}>Send counter-offer</Button></>}>
        <div className="space-y-4">
          <Field label="Counter amount (USD)"><Input type="number" step={1000} value={cAmt} onChange={(e) => setCAmt(e.target.value)} /></Field>
          <Field label="Message"><Textarea value={cMsg} onChange={(e) => setCMsg(e.target.value)} placeholder="e.g. We can meet at this price with a 30-day close." /></Field>
        </div>
      </Dialog>
    </div>
  )
}

/* =================== NOTIFICATIONS =================== */
const kindTone: Record<Notification['kind'], string> = {
  match: 'bg-teal-100 text-teal-700', lead: 'bg-sky-100 text-sky-700', appointment: 'bg-violet-100 text-violet-700', offer: 'bg-gold-100 text-gold-700', counter: 'bg-violet-100 text-violet-700',
  message: 'bg-navy-100 text-navy-700', document: 'bg-emerald-100 text-emerald-700', followup: 'bg-amber-100 text-amber-800', system: 'bg-navy-100 text-navy-700',
  rental: 'bg-teal-100 text-teal-700', maintenance: 'bg-amber-100 text-amber-800', openhouse: 'bg-sky-100 text-sky-700', agreement: 'bg-gold-100 text-gold-700', deal: 'bg-emerald-100 text-emerald-700', price: 'bg-gold-100 text-gold-700',
}
export function Notifications() {
  const user = useCurrentUser()!
  const all = useStore((s) => s.notifications)
  const markRead = useStore((s) => s.markRead)
  const markAll = useStore((s) => s.markAllRead)
  const del = useStore((s) => s.deleteNotification)
  const [f, setF] = useState<'all' | 'unread'>('all')
  const mine = all.filter((n) => n.userId === user.id && (f === 'all' || !n.read))
  return (
    <div>
      <PageHeader eyebrow="Inbox" title="Notifications" description="Generated by real application events: assignments, offers, viewings, rentals, open houses, messages and document reviews. You only get what concerns you." actions={<><Segmented value={f} onChange={setF} options={[{ value: 'all', label: 'All' }, { value: 'unread', label: `Unread (${all.filter((n) => n.userId === user.id && !n.read).length})` }]} /><Button variant="outline" onClick={() => { markAll(); toast.success('All notifications marked as read') }}><CheckCheck /> Mark all read</Button></>} />
      <Card>
        {mine.length === 0 ? <EmptyState icon={Bell} title="Nothing here" description="You're all caught up." /> : (
          <ul>
            <AnimatePresence initial={false}>
              {mine.map((n) => (
                <motion.li key={n.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, height: 0 }} className={cn('flex items-start gap-4 border-b border-line px-5 py-4 last:border-0', !n.read && 'bg-gold-50/50 dark:bg-gold-500/5')}>
                  <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl text-[11px] font-bold uppercase dark:bg-white/5 dark:text-gold-300', kindTone[n.kind])}>{n.kind.slice(0, 3)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-sm font-bold">{n.title} {!n.read && <span className="size-2 rounded-full bg-gold-400" />}</p>
                    <p className="text-sm text-muted">{n.body}</p>
                    <p className="mt-1 text-xs text-muted">{formatDateTime(n.at)}</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    {n.link && <Link to={n.link} onClick={() => markRead(n.id)}><Button size="sm" variant="outline">Open</Button></Link>}
                    {!n.read && <Button size="icon-sm" variant="ghost" onClick={() => markRead(n.id)} aria-label="Mark as read"><Check /></Button>}
                    <Button size="icon-sm" variant="ghost" onClick={() => del(n.id)} aria-label="Delete notification"><Trash2 /></Button>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </Card>
    </div>
  )
}

/* =================== PROFILE =================== */
export function Profile() {
  const user = useCurrentUser()!
  const update = useStore((s) => s.updateProfile)
  const changePassword = useStore((s) => s.changePassword)
  const [pwBusy, setPwBusy] = useState(false)
  const logins = useStore((s) => s.logins)
  const [form, setForm] = useState({ name: user.name, phone: user.phone, city: user.city, state: user.state, bio: user.bio ?? '', title: user.title ?? '' })
  const [pw, setPw] = useState({ cur: '', next: '' })
  const loc = useLocation()
  const history = logins.filter((l) => l.userId === user.id).slice(0, 10)
  const onAvatar = (file?: File) => {
    if (!file) return
    if (!file.type.startsWith('image/')) return toast.error('Please choose an image file.')
    if (file.size > 2 * 1024 * 1024) return toast.error('Image must be under 2 MB for local storage.')
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const c = document.createElement('canvas')
        const s = 256
        c.width = s; c.height = s
        const ctx = c.getContext('2d')!
        const m = Math.min(img.width, img.height)
        ctx.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, s, s)
        report(update({ avatar: c.toDataURL('image/jpeg', 0.85) }), 'Profile picture updated')
      }
      img.src = reader.result as string
    }
    reader.readAsDataURL(file)
  }
  return (
    <div key={loc.key}>
      <PageHeader eyebrow="Account" title="Profile settings" description="Manage your personal details, profile picture, password and login history." />
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <Card className="h-fit p-6 text-center">
          <Avatar name={user.name} src={user.avatar} size={112} className="mx-auto ring-4 ring-gold-100 dark:ring-gold-500/20" />
          <p className="mt-4 text-lg font-bold">{user.name}</p>
          <p className="text-sm text-muted">{user.email}</p>
          <Badge tone="gold" className="mt-2">{user.role}</Badge>
          <label className="mt-5 block">
            <span className="inline-flex h-9 cursor-pointer items-center rounded-xl border border-line px-4 text-sm font-semibold hover:border-gold-300">Upload new photo</span>
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => onAvatar(e.target.files?.[0])} />
          </label>
          {user.avatar && <button className="mt-2 block w-full text-xs text-red-600 hover:underline" onClick={() => report(update({ avatar: undefined }), 'Photo removed')}>Remove photo</button>}
          <p className="mt-4 text-xs text-muted">Member since {formatDate(user.createdAt)}</p>
        </Card>
        <div className="space-y-6">
          <Card className="p-6">
            <p className="mb-4 font-bold">Personal information</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
              <Field label="Phone" hint="(555) 555-5555"><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: formatPhone(e.target.value) })} /></Field>
              <Field label="City"><Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></Field>
              <Field label="State (2-letter)"><Input value={form.state} maxLength={2} onChange={(e) => setForm({ ...form, state: e.target.value.toUpperCase() })} /></Field>
              {(user.role === 'agent' || user.role === 'admin') && <Field label="Title" className="sm:col-span-2"><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>}
              <Field label="Bio" className="sm:col-span-2"><Textarea value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} /></Field>
            </div>
            <Button className="mt-5" onClick={() => report(update(user.role === 'agent' || user.role === 'admin' ? form : { ...form, title: undefined }))}>Save changes</Button>
          </Card>
          <Card className="p-6">
            <p className="mb-4 font-bold">Change password</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Current password"><Input type="password" value={pw.cur} onChange={(e) => setPw({ ...pw, cur: e.target.value })} /></Field>
              <Field label="New password" hint="8+ chars, uppercase & number"><Input type="password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></Field>
            </div>
            <Button variant="outline" className="mt-5" loading={pwBusy} onClick={async () => {
              setPwBusy(true)
              const r = await changePassword(pw.cur, pw.next)
              setPwBusy(false)
              if (report(r)) setPw({ cur: '', next: '' })
            }}>Update password</Button>
          </Card>
          <Card>
            <div className="border-b border-line px-6 py-4"><p className="font-bold">Login history</p><p className="text-xs text-muted">Recorded locally for this demo</p></div>
            <ul>
              {history.length === 0 && <li className="px-6 py-6 text-sm text-muted">No sign-ins recorded yet.</li>}
              {history.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-3 border-b border-line px-6 py-3 text-sm last:border-0">
                  <div><p className="font-semibold">{l.device}</p><p className="text-xs text-muted">{l.location}</p></div>
                  <div className="text-right"><Badge tone={l.success ? 'green' : 'red'}>{l.success ? 'Success' : 'Failed'}</Badge><p className="mt-0.5 text-xs text-muted">{formatDateTime(l.at)}</p></div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  )
}
