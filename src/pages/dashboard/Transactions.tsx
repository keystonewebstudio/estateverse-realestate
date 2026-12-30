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
import './Transactions.css'

// appointments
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
        <div className="appointments-grid">
          <AnimatePresence>
            {mine.map((a) => {
              const p = props.find((x) => x.id === a.propertyId)
              const buyer = users.find((u) => u.id === a.buyerId)
              const agent = users.find((u) => u.id === a.agentId)
              const active = a.status === 'Requested' || a.status === 'Confirmed' || a.status === 'Rescheduled'
              const party = user.role === 'buyer' ? `Agent: ${agent?.name}` : `Buyer: ${buyer?.name}`
              return (
                <motion.div key={a.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  <Card className="appointments-card">
                    <div className="appointments-stack">
                      <span className="appointments-label">{new Date(a.date + 'T12:00').toLocaleDateString('en-US', { month: 'short' })}</span>
                      <span className="font-display appointments-label-2">{new Date(a.date + 'T12:00').getDate()}</span>
                      <span className="appointments-label-3">{new Date(a.date + 'T12:00').toLocaleDateString('en-US', { weekday: 'short' })}</span>
                    </div>
                    <div className="transactions-box">
                      <div className="appointments-row">
                        <Link to={`/property/${a.propertyId}`} className="appointments-link">{p?.title ?? 'Removed property'}</Link>
                        <StatusBadge status={a.status} />
                      </div>
                      <p className="appointments-note"><MapPin className="size-3" /> {p ? `${p.address}, ${p.city}, ${p.state}` : '—'}</p>
                      <p className="appointments-text"><span className="appointments-label-4"><Clock className="appointments-clock-icon" />{formatDate(a.date)} · {formatTime(a.time)}</span><span className="text-muted">{party}</span></p>
                      {a.note && <p className="appointments-note-2">“{a.note}”</p>}
                      {active && (
                        <div className="appointments-group">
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

// offers
export function Offers() {
  const user = useCurrentUser()!
  const { offers: all } = useScoped()
  const props = useStore((s) => s.properties)
  const users = useStore((s) => s.users)
  const { review, accept, reject, counter, respond, withdraw } = {
    review: useStore((s) => s.reviewOffer), accept: useStore((s) => s.acceptOffer), reject: useStore((s) => s.rejectOffer),
    counter: useStore((s) => s.counterOffer), respond: useStore((s) => s.buyerRespondCounter), withdraw: useStore((s) => s.withdrawOffer),
  }
  // tab is in the url so old links still work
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
                  <div className="offers-stack">
                    <SmartImage src={p?.images[0]} alt={p?.title ?? 'Property'} className="offers-image" />
                    <div className="transactions-box">
                      <div className="offers-list-price-group">
                        <div>
                          <Link to={`/property/${o.propertyId}`} className="offers-link">{p?.title ?? 'Property'}</Link>
                          <p className="transactions-note">List price {p ? formatUSD(p.price) : '—'} · Buyer {buyer?.name} · Seller {seller?.name}</p>
                        </div>
                        <StatusBadge status={o.status} />
                      </div>
                      <div className="offers-offer-grid">
                        <div><p className="offers-note">Offer</p><p className="font-display offers-text">{formatUSD(o.amount)}</p></div>
                        <div><p className="offers-note">Counter</p><p className="font-display offers-text-2">{o.counterAmount ? formatUSD(o.counterAmount) : '—'}</p></div>
                        <div><p className="offers-note">Submitted</p><p className="offers-text-3">{formatDateTime(o.createdAt)}</p></div>
                        <div><p className="offers-note">Updated</p><p className="offers-text-3">{timeAgo(o.updatedAt)}</p></div>
                      </div>
                      <div className="offers-offer-progress-row" aria-label="Offer progress">
                        {steps.map((s, i) => (
                          <div key={s} className="offers-row">
                            <span className={cn('offers-label', i <= stepIdx(o) ? (o.status === 'Rejected' || o.status === 'Withdrawn') && i === 3 ? 'offers-label-on' : 'offers-label-off' : 'offers-label-off-2')} />
                          </div>
                        ))}
                      </div>
                      {o.message && <p className="offers-note-2">“{o.message}”</p>}
                      {o.terms && <p className="offers-text-4"><b>Terms:</b> {describeTerms(o.terms)}</p>}
                      {o.status === 'Accepted' && <Link to="/dashboard/closings" className="offers-open-closing-tracker-link">Open closing tracker →</Link>}
                    </div>
                  </div>
                  <div className="offers-group">
                    <Button size="sm" variant="ghost" onClick={() => setHistoryOf(o)}><History /> History ({o.history.length})</Button>
                    <div className="offers-group-2">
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
        <ol className="offers-list">
          {historyOf?.history.map((h) => (
            <li key={h.id} className="relative">
              <span className="offers-badge" />
              <p className="offers-text-5">{h.action}{h.amount ? ` · ${formatUSD(h.amount)}` : ''}</p>
              <p className="transactions-note">{h.by} · {formatDateTime(h.at)}</p>
              {h.message && <p className="offers-text-6">{h.message}</p>}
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

// notifications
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
                <motion.li key={n.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, height: 0 }} className={cn('notifications-item', !n.read && 'notifications-item-on')}>
                  <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl text-[11px] font-bold uppercase dark:bg-white/5 dark:text-gold-300', kindTone[n.kind])}>{n.kind.slice(0, 3)}</span>
                  <div className="transactions-box">
                    <p className="notifications-text">{n.title} {!n.read && <span className="notifications-dot" />}</p>
                    <p className="transactions-note-2">{n.body}</p>
                    <p className="notifications-note">{formatDateTime(n.at)}</p>
                  </div>
                  <div className="notifications-row">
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

// profile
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
      <div className="profile-member-since-grid">
        <Card className="profile-member-since-card">
          <Avatar name={user.name} src={user.avatar} size={112} className="profile-avatar" />
          <p className="profile-text">{user.name}</p>
          <p className="transactions-note-2">{user.email}</p>
          <Badge tone="gold" className="mt-2">{user.role}</Badge>
          <label className="profile-label">
            <span className="profile-upload-new-photo-label">Upload new photo</span>
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => onAvatar(e.target.files?.[0])} />
          </label>
          {user.avatar && <button className="profile-remove-photo-btn" onClick={() => report(update({ avatar: undefined }), 'Photo removed')}>Remove photo</button>}
          <p className="profile-member-since-note">Member since {formatDate(user.createdAt)}</p>
        </Card>
        <div className="space-y-6">
          <Card className="p-6">
            <p className="profile-text-2">Personal information</p>
            <div className="profile-grid">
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
            <p className="profile-text-2">Change password</p>
            <div className="profile-grid">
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
            <div className="profile-login-history-box"><p className="font-bold">Login history</p><p className="transactions-note">Recorded locally for this demo</p></div>
            <ul>
              {history.length === 0 && <li className="profile-sign-ins-recorded-item">No sign-ins recorded yet.</li>}
              {history.map((l) => (
                <li key={l.id} className="profile-item">
                  <div><p className="font-semibold">{l.device}</p><p className="transactions-note">{l.location}</p></div>
                  <div className="text-right"><Badge tone={l.success ? 'green' : 'red'}>{l.success ? 'Success' : 'Failed'}</Badge><p className="profile-note">{formatDateTime(l.at)}</p></div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  )
}
