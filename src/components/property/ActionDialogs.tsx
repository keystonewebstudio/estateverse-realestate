import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { CalendarCheck2, CheckCircle2, Clock, FileSignature } from 'lucide-react'
import type { Financing, Property } from '@/types'
import { LEAD_PAINT_YEAR } from '@/types'
import { defaultTerms, useCurrentUser, useStore, useUserById } from '@/store/useStore'
import { Dialog } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/form'
import { Avatar } from '@/components/ui/misc'
import { addDays, cn, formatDate, formatTime, formatUSD, isoDate } from '@/lib/utils'

export const TIME_SLOTS = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00']

export function SlotPicker({ agentId, date, setDate, time, setTime, ignoreId }: { agentId: string; date: string; setDate: (d: string) => void; time: string; setTime: (t: string) => void; ignoreId?: string }) {
  const isTaken = useStore((s) => s.isSlotTaken)
  useStore((s) => s.appointments) // re-render on changes
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => addDays(i + 1)), [])
  return (
    <div className="space-y-4">
      <div>
        <p className="mb-2 text-[13px] font-semibold">Select a date</p>
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
          {days.map((d) => {
            const iso = isoDate(d)
            const sunday = d.getDay() === 0
            return (
              <button
                key={iso}
                type="button"
                disabled={sunday}
                onClick={() => { setDate(iso); setTime('') }}
                className={cn('flex w-16 shrink-0 flex-col items-center rounded-xl border px-2 py-2 text-center transition', date === iso ? 'border-gold-400 bg-gold-50 dark:bg-gold-500/10' : 'border-line hover:border-gold-300', sunday && 'cursor-not-allowed opacity-40')}
              >
                <span className="text-[10px] font-bold text-muted uppercase">{d.toLocaleDateString('en-US', { weekday: 'short' })}</span>
                <span className="font-display text-lg font-semibold">{d.getDate()}</span>
                <span className="text-[10px] text-muted">{d.toLocaleDateString('en-US', { month: 'short' })}</span>
              </button>
            )
          })}
        </div>
      </div>
      {date && (
        <div>
          <p className="mb-2 text-[13px] font-semibold">Available times on {formatDate(date)} <span className="font-normal text-muted">(agent's calendar)</span></p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {TIME_SLOTS.map((t) => {
              const taken = isTaken(agentId, date, t, ignoreId)
              return (
                <button
                  key={t}
                  type="button"
                  disabled={taken}
                  onClick={() => setTime(t)}
                  className={cn('rounded-lg border px-2 py-2 text-xs font-semibold transition', time === t ? 'border-navy-900 bg-navy-900 text-white dark:border-gold-400 dark:bg-gold-400 dark:text-navy-950' : 'border-line hover:border-gold-300', taken && 'cursor-not-allowed line-through opacity-40')}
                  title={taken ? 'Already booked' : 'Available'}
                >
                  {formatTime(t)}
                </button>
              )
            })}
          </div>
          <p className="mt-2 flex items-center gap-1 text-[11px] text-muted"><Clock className="size-3" /> Crossed-out slots are already booked for this agent.</p>
        </div>
      )}
    </div>
  )
}

/** Written buyer agreement, required before touring or offering on a for-sale home (US practice since Aug 17, 2024). */
export function AgreementPanel({ agentId, onSigned }: { agentId: string; onSigned?: () => void }) {
  const user = useCurrentUser()
  const agent = useUserById(agentId)
  const sign = useStore((s) => s.signBuyerAgreement)
  const [name, setName] = useState('')
  const [agree, setAgree] = useState(false)
  if (!user || !agent) return null
  const fee = agent.buyerFeePct ?? 2.5
  return (
    <div className="rounded-2xl border border-gold-300 bg-gold-50/60 p-4 dark:bg-gold-500/5">
      <p className="flex items-center gap-2 font-bold"><FileSignature className="size-4 text-gold-600" /> Step 1: Sign a buyer agreement with {agent.name}</p>
      <p className="mt-1 text-xs text-muted">Since August 17, 2024, US agents who use an MLS must have a written agreement with a buyer before touring a home or writing an offer. This one is non-exclusive and covers touring and offers.</p>
      <ul className="mt-3 space-y-1 rounded-xl surface p-3 text-xs">
        <li><b>Agent:</b> {agent.name}, {agent.title ?? 'Licensed agent'} · License {agent.license ?? 'on file'}{agent.licenseState ? ` (${agent.licenseState})` : ''}</li>
        <li><b>Services:</b> show homes, advise on pricing, prepare and negotiate offers, coordinate the closing.</li>
        <li><b>Compensation:</b> {fee}% of the purchase price, paid at closing (negotiable; may be paid by the seller if offered).</li>
        <li><b>Type and term:</b> non-exclusive, 90 days; either side can end it at any time from Buyer Agreements.</li>
      </ul>
      <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
        <Field label={`Type your full name to sign (${user.name})`}><Input value={name} onChange={(e) => setName(e.target.value)} placeholder={user.name} aria-label="Signature" /></Field>
        <Button disabled={!agree || !name.trim()} onClick={() => { const r = sign(agentId, name); if (!r.ok) return toast.error(r.error); toast.success('Buyer agreement signed', { description: `You can now tour homes and make offers with ${agent.name}.` }); onSigned?.() }}><FileSignature /> Sign agreement</Button>
      </div>
      <label className="mt-2 flex items-start gap-2 text-xs"><input type="checkbox" className="mt-0.5 size-4 accent-[#b98c3c]" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> I have read the agreement, including the agent's compensation, and agree to it. (Electronic signature, demo.)</label>
    </div>
  )
}

export function ViewingDialog({ property, open, onOpenChange }: { property: Property; open: boolean; onOpenChange: (v: boolean) => void }) {
  const user = useCurrentUser()
  const agent = useUserById(property.agentId)
  const request = useStore((s) => s.requestAppointment)
  const hasAgreement = useStore((s) => !!user && !!s.agreements.find((a) => a.buyerId === user.id && a.agentId === property.agentId && a.status === 'Active' && a.expiresAt >= isoDate(new Date())))
  const needsAgreement = property.listingType === 'sale' && !hasAgreement
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [note, setNote] = useState('')
  const submit = () => {
    if (!user) return
    if (!date || !time) return toast.error('Please choose a date and time.')
    const r = request({ propertyId: property.id, buyerId: user.id, agentId: property.agentId, date, time, note })
    if (!r.ok) return toast.error(r.error)
    toast.success('Viewing requested', { description: `${formatDate(date)} at ${formatTime(time)}, awaiting agent confirmation.` })
    onOpenChange(false)
    setDate(''); setTime(''); setNote('')
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Request a viewing" description={`${property.title} · ${property.address}, ${property.city}, ${property.state}`} size="lg"
      footer={<><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button onClick={submit} disabled={needsAgreement || !date || !time}><CalendarCheck2 /> Request viewing</Button></>}
    >
      {agent && (
        <div className="mb-5 flex items-center gap-3 rounded-xl surface-2 p-3">
          <Avatar name={agent.name} src={agent.avatar} size={40} />
          <div className="text-sm"><p className="font-bold">{agent.name}</p><p className="text-xs text-muted">{agent.title} · {agent.phone}</p></div>
        </div>
      )}
      {needsAgreement ? <AgreementPanel agentId={property.agentId} /> : (
        <>
          {property.listingType === 'sale' && <p className="mb-4 flex items-center gap-1.5 text-xs font-semibold text-teal-700 dark:text-teal-300"><CheckCircle2 className="size-4" /> Buyer agreement with {agent?.name} on file</p>}
          <SlotPicker agentId={property.agentId} date={date} setDate={setDate} time={time} setTime={setTime} />
          <Field label="Note for the agent (optional)" className="mt-4">
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything you'd like to see in particular?" />
          </Field>
        </>
      )}
    </Dialog>
  )
}

export function OfferDialog({ property, open, onOpenChange }: { property: Property; open: boolean; onOpenChange: (v: boolean) => void }) {
  const user = useCurrentUser()
  const submitOffer = useStore((s) => s.submitOffer)
  const agent = useUserById(property.agentId)
  const hasAgreement = useStore((s) => !!user && !!s.agreements.find((a) => a.buyerId === user.id && a.agentId === property.agentId && a.status === 'Active' && a.expiresAt >= isoDate(new Date())))
  const initial = () => ({ amount: Math.round((property.price * 0.97) / 1000) * 1000, message: '', ...defaultTerms(Math.round(property.price * 0.97)) })
  const [f, setF] = useState(initial)
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }))
  const pre1978 = property.yearBuilt < LEAD_PAINT_YEAR
  const pct = ((f.amount - property.price) / property.price) * 100
  const loan = f.financing === 'Cash' ? 0 : f.amount * (1 - f.downPaymentPct / 100)
  const submit = () => {
    const { amount, message, ...terms } = f
    const r = submitOffer(property.id, amount, message, { ...terms, financingContingency: terms.financing === 'Cash' ? false : terms.financingContingency })
    if (!r.ok) return toast.error(r.error)
    toast.success('Offer submitted', { description: `${formatUSD(amount)} on ${property.title}` })
    setF(initial())
    onOpenChange(false)
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Submit an offer" description={`${property.title} · listed at ${formatUSD(property.price)}`} size="lg"
      footer={<><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button variant="gold" onClick={submit} disabled={!hasAgreement}>Submit offer</Button></>}
    >
      {!hasAgreement ? <AgreementPanel agentId={property.agentId} /> : (
        <div className="space-y-5">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-teal-700 dark:text-teal-300"><CheckCircle2 className="size-4" /> Your offer will be presented by {agent?.name} under your buyer agreement.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Offer price (USD)" htmlFor="amount">
              <Input id="amount" type="number" step={1000} value={f.amount} onChange={(e) => { const a = +e.target.value; set({ amount: a, earnestMoney: Math.round((a * 0.02) / 100) * 100 }) }} />
            </Field>
            <div className="flex items-end"><div className="flex w-full items-center justify-between rounded-xl surface-2 px-3.5 py-2.5 text-sm"><span className="text-muted">vs. list price</span><span className={cn('font-bold', pct < 0 ? 'text-amber-600' : 'text-teal-600')}>{pct >= 0 ? '+' : ''}{pct.toFixed(1)}%</span></div></div>
            <Field label="Earnest money deposit (USD)" hint="Held in escrow; typically 1–3% of the price"><Input type="number" step={500} value={f.earnestMoney} onChange={(e) => set({ earnestMoney: +e.target.value })} /></Field>
            <Field label="Financing">
              <Select value={f.financing} onChange={(e) => { const v = e.target.value as Financing; set({ financing: v, downPaymentPct: v === 'Cash' ? 100 : v === 'FHA' ? 3.5 : v === 'VA' ? 0 : 20, financingContingency: v !== 'Cash' }) }}>
                <option value="Conventional">Conventional loan</option><option value="FHA">FHA loan</option><option value="VA">VA loan</option><option value="Cash">All cash</option>
              </Select>
            </Field>
            {f.financing !== 'Cash' && <Field label="Down payment (%)" hint={`Loan amount ≈ ${formatUSD(loan)}`}><Input type="number" step={0.5} value={f.downPaymentPct} onChange={(e) => set({ downPaymentPct: +e.target.value })} /></Field>}
            <Field label="Target closing date" hint={f.financing === 'Cash' ? 'Cash: 7+ days' : 'Financed: usually 30–45 days'}><Input type="date" value={f.closingDate} onChange={(e) => set({ closingDate: e.target.value })} /></Field>
          </div>
          <div className="rounded-xl border border-line p-4">
            <p className="text-sm font-bold">Contingencies</p>
            <p className="mb-3 text-xs text-muted">Conditions that let you cancel and get your earnest money back if they aren't met.</p>
            <div className="grid gap-2 sm:grid-cols-3">
              <Checkbox id="c-insp" label="Home inspection" checked={f.inspectionContingency} onChange={(v) => set({ inspectionContingency: v })} />
              <Checkbox id="c-appr" label="Appraisal" checked={f.appraisalContingency} onChange={(v) => set({ appraisalContingency: v })} />
              {f.financing !== 'Cash' && <Checkbox id="c-fin" label="Financing" checked={f.financingContingency} onChange={(v) => set({ financingContingency: v })} />}
            </div>
            <Field label="Contingency period (days)" className="mt-3 max-w-48"><Input type="number" min={3} max={30} value={f.contingencyDays} onChange={(e) => set({ contingencyDays: +e.target.value })} /></Field>
          </div>
          {pre1978 && (
            <label className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs dark:bg-amber-500/10">
              <input type="checkbox" className="mt-0.5 size-4 accent-[#b98c3c]" checked={!!f.leadPaintAcknowledged} onChange={(e) => set({ leadPaintAcknowledged: e.target.checked })} />
              <span><b>Lead-based paint (built {property.yearBuilt}).</b> I received the seller's lead-based paint disclosure{property.leadPaint ? ` ("${property.leadPaint.status === 'known' ? 'known lead-based paint' : 'no known lead-based paint'}")` : ''} and the EPA pamphlet "Protect Your Family From Lead in Your Home". Federal law requires this for homes built before 1978.</span>
            </label>
          )}
          <Field label="Message to the seller (optional)"><Textarea value={f.message} onChange={(e) => set({ message: e.target.value })} placeholder="e.g. Pre-approved with Chase; flexible on move-in." /></Field>
          <p className="text-xs text-muted">Workflow: Submitted → Under Review → Countered → Accepted / Rejected. Once accepted, the deal moves to the Closing tracker. Demo only: no binding contract is created.</p>
        </div>
      )}
    </Dialog>
  )
}

const contactSchema = z.object({
  name: z.string().min(2, 'Enter your name'),
  email: z.string().email('Enter a valid email'),
  phone: z.string().regex(/^$|^\(\d{3}\) \d{3}-\d{4}$/, 'Use (555) 555-5555 format').optional(),
  message: z.string().min(10, 'Message should be at least 10 characters'),
})
type ContactIn = z.infer<typeof contactSchema>

export function ContactAgentDialog({ property, open, onOpenChange }: { property: Property; open: boolean; onOpenChange: (v: boolean) => void }) {
  const user = useCurrentUser()
  const agent = useUserById(property.agentId)
  const addInquiry = useStore((s) => s.addInquiry)
  const { register, handleSubmit, reset, formState: { errors } } = useForm<ContactIn>({
    resolver: zodResolver(contactSchema),
    values: { name: user?.name ?? '', email: user?.email ?? '', phone: user?.phone ?? '', message: `Hi ${agent?.name.split(' ')[0] ?? ''}, I'm interested in ${property.title}. Could you share more details?` },
  })
  const onSubmit = (d: ContactIn) => {
    const r = addInquiry({ propertyId: property.id, fromName: d.name, fromEmail: d.email, fromUserId: user?.id, fromPhone: d.phone, message: d.message })
    if (!r.ok) return toast.error(r.error)
    toast.success('Message sent to the agent', { description: user ? 'The conversation is in your Messages inbox.' : 'The agent and seller were notified in-app (demo).' })
    reset()
    onOpenChange(false)
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={`Contact ${agent?.name ?? 'agent'}`} description={property.title}
      footer={<><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button onClick={handleSubmit(onSubmit)}>Send message</Button></>}
    >
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit(onSubmit)} noValidate>
        <Field label="Full name" error={errors.name?.message}><Input {...register('name')} aria-invalid={!!errors.name} /></Field>
        <Field label="Email" error={errors.email?.message}><Input type="email" {...register('email')} aria-invalid={!!errors.email} /></Field>
        <Field label="Phone" error={errors.phone?.message} className="sm:col-span-2"><Input placeholder="(555) 555-5555" {...register('phone')} /></Field>
        <Field label="Message" error={errors.message?.message} className="sm:col-span-2"><Textarea rows={4} {...register('message')} aria-invalid={!!errors.message} /></Field>
      </form>
    </Dialog>
  )
}
