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
import './ActionDialogs.css'

export const TIME_SLOTS = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00']

// next 14 days, sunday is off
export function SlotPicker({ agentId, date, setDate, time, setTime, ignoreId }: { agentId: string; date: string; setDate: (d: string) => void; time: string; setTime: (t: string) => void; ignoreId?: string }) {
  const isTaken = useStore((s) => s.isSlotTaken)
  useStore((s) => s.appointments) // re-render on changes
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => addDays(i + 1)), [])
  return (
    <div className="space-y-4">
      <div>
        <p className="slot-picker-text">Select a date</p>
        <div className="slot-picker-row">
          {days.map((d) => {
            const iso = isoDate(d)
            const sunday = d.getDay() === 0
            return (
              <button
                key={iso}
                type="button"
                disabled={sunday}
                onClick={() => { setDate(iso); setTime('') }}
                className={cn('slot-picker-btn', date === iso ? 'slot-picker-btn-on' : 'slot-picker-btn-off', sunday && 'slot-picker-btn-on-2')}
              >
                <span className="slot-picker-label">{d.toLocaleDateString('en-US', { weekday: 'short' })}</span>
                <span className="font-display slot-picker-label-2">{d.getDate()}</span>
                <span className="slot-picker-label-3">{d.toLocaleDateString('en-US', { month: 'short' })}</span>
              </button>
            )
          })}
        </div>
      </div>
      {date && (
        <div>
          <p className="slot-picker-text">Available times on {formatDate(date)} <span className="slot-picker-agents-calendar-label">(agent's calendar)</span></p>
          <div className="slot-picker-grid">
            {TIME_SLOTS.map((t) => {
              const taken = isTaken(agentId, date, t, ignoreId)
              return (
                <button
                  key={t}
                  type="button"
                  disabled={taken}
                  onClick={() => setTime(t)}
                  className={cn('slot-picker-btn-2', time === t ? 'slot-picker-btn-2-on' : 'slot-picker-btn-2-off', taken && 'slot-picker-btn-2-on-2')}
                  title={taken ? 'Already booked' : 'Available'}
                >
                  {formatTime(t)}
                </button>
              )
            })}
          </div>
          <p className="slot-picker-crossed-out-slots-note"><Clock className="size-3" /> Crossed-out slots are already booked for this agent.</p>
        </div>
      )}
    </div>
  )
}

// buyer agreement, needed before a tour or offer on a sale home
export function AgreementPanel({ agentId, onSigned }: { agentId: string; onSigned?: () => void }) {
  const user = useCurrentUser()
  const agent = useUserById(agentId)
  const sign = useStore((s) => s.signBuyerAgreement)
  const [name, setName] = useState('')
  const [agree, setAgree] = useState(false)
  if (!user || !agent) return null
  const fee = agent.buyerFeePct ?? 2.5
  return (
    <div className="agreement-panel-step-sign-buyer-box">
      <p className="agreement-panel-step-sign-buyer-text"><FileSignature className="agreement-panel-file-signature-icon" /> Step 1: Sign a buyer agreement with {agent.name}</p>
      <p className="agreement-panel-since-august-us-note">Since August 17, 2024, US agents who use an MLS must have a written agreement with a buyer before touring a home or writing an offer. This one is non-exclusive and covers touring and offers.</p>
      <ul className="agreement-panel-list">
        <li><b>Agent:</b> {agent.name}, {agent.title ?? 'Licensed agent'} · License {agent.license ?? 'on file'}{agent.licenseState ? ` (${agent.licenseState})` : ''}</li>
        <li><b>Services:</b> show homes, advise on pricing, prepare and negotiate offers, coordinate the closing.</li>
        <li><b>Compensation:</b> {fee}% of the purchase price, paid at closing (negotiable; may be paid by the seller if offered).</li>
        <li><b>Type and term:</b> non-exclusive, 90 days; either side can end it at any time from Buyer Agreements.</li>
      </ul>
      <div className="agreement-panel-grid">
        <Field label={`Type your full name to sign (${user.name})`}><Input value={name} onChange={(e) => setName(e.target.value)} placeholder={user.name} aria-label="Signature" /></Field>
        <Button disabled={!agree || !name.trim()} onClick={() => { const r = sign(agentId, name); if (!r.ok) return toast.error(r.error); toast.success('Buyer agreement signed', { description: `You can now tour homes and make offers with ${agent.name}.` }); onSigned?.() }}><FileSignature /> Sign agreement</Button>
      </div>
      <label className="agreement-panel-have-read-agreement-label"><input type="checkbox" className="action-dialogs-input" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> I have read the agreement, including the agent's compensation, and agree to it. (Electronic signature, demo.)</label>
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
        <div className="viewing-dialog-row">
          <Avatar name={agent.name} src={agent.avatar} size={40} />
          <div className="text-sm"><p className="font-bold">{agent.name}</p><p className="action-dialogs-note">{agent.title} · {agent.phone}</p></div>
        </div>
      )}
      {needsAgreement ? <AgreementPanel agentId={property.agentId} /> : (
        <>
          {property.listingType === 'sale' && <p className="viewing-dialog-buyer-agreement-text"><CheckCircle2 className="size-4" /> Buyer agreement with {agent?.name} on file</p>}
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
          <p className="offer-dialog-offer-will-be-text"><CheckCircle2 className="size-4" /> Your offer will be presented by {agent?.name} under your buyer agreement.</p>
          <div className="action-dialogs-grid">
            <Field label="Offer price (USD)" htmlFor="amount">
              <Input id="amount" type="number" step={1000} value={f.amount} onChange={(e) => { const a = +e.target.value; set({ amount: a, earnestMoney: Math.round((a * 0.02) / 100) * 100 }) }} />
            </Field>
            <div className="offer-dialog-row"><div className="offer-dialog-row-2"><span className="text-muted">vs. list price</span><span className={cn('offer-dialog-label', pct < 0 ? 'offer-dialog-label-on' : 'offer-dialog-label-off')}>{pct >= 0 ? '+' : ''}{pct.toFixed(1)}%</span></div></div>
            <Field label="Earnest money deposit (USD)" hint="Held in escrow; typically 1–3% of the price"><Input type="number" step={500} value={f.earnestMoney} onChange={(e) => set({ earnestMoney: +e.target.value })} /></Field>
            <Field label="Financing">
              <Select value={f.financing} onChange={(e) => { const v = e.target.value as Financing; set({ financing: v, downPaymentPct: v === 'Cash' ? 100 : v === 'FHA' ? 3.5 : v === 'VA' ? 0 : 20, financingContingency: v !== 'Cash' }) }}>
                <option value="Conventional">Conventional loan</option><option value="FHA">FHA loan</option><option value="VA">VA loan</option><option value="Cash">All cash</option>
              </Select>
            </Field>
            {f.financing !== 'Cash' && <Field label="Down payment (%)" hint={`Loan amount ≈ ${formatUSD(loan)}`}><Input type="number" step={0.5} value={f.downPaymentPct} onChange={(e) => set({ downPaymentPct: +e.target.value })} /></Field>}
            <Field label="Target closing date" hint={f.financing === 'Cash' ? 'Cash: 7+ days' : 'Financed: usually 30–45 days'}><Input type="date" value={f.closingDate} onChange={(e) => set({ closingDate: e.target.value })} /></Field>
          </div>
          <div className="offer-dialog-contingencies-box">
            <p className="offer-dialog-contingencies-text">Contingencies</p>
            <p className="offer-dialog-conditions-let-cancel-note">Conditions that let you cancel and get your earnest money back if they aren't met.</p>
            <div className="offer-dialog-grid">
              <Checkbox id="c-insp" label="Home inspection" checked={f.inspectionContingency} onChange={(v) => set({ inspectionContingency: v })} />
              <Checkbox id="c-appr" label="Appraisal" checked={f.appraisalContingency} onChange={(v) => set({ appraisalContingency: v })} />
              {f.financing !== 'Cash' && <Checkbox id="c-fin" label="Financing" checked={f.financingContingency} onChange={(v) => set({ financingContingency: v })} />}
            </div>
            <Field label="Contingency period (days)" className="offer-dialog-field"><Input type="number" min={3} max={30} value={f.contingencyDays} onChange={(e) => set({ contingencyDays: +e.target.value })} /></Field>
          </div>
          {pre1978 && (
            <label className="offer-dialog-label-2">
              <input type="checkbox" className="action-dialogs-input" checked={!!f.leadPaintAcknowledged} onChange={(e) => set({ leadPaintAcknowledged: e.target.checked })} />
              <span><b>Lead-based paint (built {property.yearBuilt}).</b> I received the seller's lead-based paint disclosure{property.leadPaint ? ` ("${property.leadPaint.status === 'known' ? 'known lead-based paint' : 'no known lead-based paint'}")` : ''} and the EPA pamphlet "Protect Your Family From Lead in Your Home". Federal law requires this for homes built before 1978.</span>
            </label>
          )}
          <Field label="Message to the seller (optional)"><Textarea value={f.message} onChange={(e) => set({ message: e.target.value })} placeholder="e.g. Pre-approved with Chase; flexible on move-in." /></Field>
          <p className="action-dialogs-note">Workflow: Submitted → Under Review → Countered → Accepted / Rejected. Once accepted, the deal moves to the Closing tracker. Demo only: no binding contract is created.</p>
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
      <form className="action-dialogs-grid" onSubmit={handleSubmit(onSubmit)} noValidate>
        <Field label="Full name" error={errors.name?.message}><Input {...register('name')} aria-invalid={!!errors.name} /></Field>
        <Field label="Email" error={errors.email?.message}><Input type="email" {...register('email')} aria-invalid={!!errors.email} /></Field>
        <Field label="Phone" error={errors.phone?.message} className="sm:col-span-2"><Input placeholder="(555) 555-5555" {...register('phone')} /></Field>
        <Field label="Message" error={errors.message?.message} className="sm:col-span-2"><Textarea rows={4} {...register('message')} aria-invalid={!!errors.message} /></Field>
      </form>
    </Dialog>
  )
}
