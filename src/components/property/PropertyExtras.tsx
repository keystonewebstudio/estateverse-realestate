import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, TrendingDown, TrendingUp, Users } from 'lucide-react'
import type { Property } from '@/types'
import { openHouseOver, useCurrentUser, useStore } from '@/store/useStore'
import { Dialog } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Checkbox, Field, Input, Textarea } from '@/components/ui/form'
import { Badge, Card } from '@/components/ui/misc'
import { report } from '@/lib/feedback'
import { addDays, formatDate, formatTime, formatUSD, isoDate } from '@/lib/utils'
import './PropertyExtras.css'

// difference between the last two prices
export function priceChange(p: Property) {
  const h = p.priceHistory ?? []
  if (h.length < 2) return null
  const prev = h[h.length - 2].price
  return { prev, diff: p.price - prev, pct: ((p.price - prev) / prev) * 100 }
}

// newest price first
export function PriceHistory({ property }: { property: Property }) {
  const h = property.priceHistory ?? []
  if (h.length < 2) return null
  return (
    <Card className="p-5">
      <p className="price-history-price-history-text">Price history</p>
      <ol className="price-history-list">
        {[...h].reverse().map((e, i, arr) => {
          const older = arr[i + 1]
          const d = older ? e.price - older.price : 0
          return (
            <li key={e.at + i} className="price-history-item">
              <span className="text-muted">{formatDate(e.at)}</span>
              <span className="price-history-label">
                {formatUSD(e.price)}{property.listingType === 'rent' ? '/mo' : ''}
                {older ? d < 0 ? <Badge tone="green"><TrendingDown className="size-3" />{formatUSD(Math.abs(d))}</Badge> : <Badge tone="amber"><TrendingUp className="size-3" />{formatUSD(d)}</Badge> : <Badge>Listed</Badge>}
              </span>
            </li>
          )
        })}
      </ol>
    </Card>
  )
}

export function OpenHousesPanel({ property }: { property: Property }) {
  const user = useCurrentUser()
  const all = useStore((s) => s.openHouses)
  const register = useStore((s) => s.registerOpenHouse)
  const unregister = useStore((s) => s.unregisterOpenHouse)
  const list = all.filter((o) => o.propertyId === property.id && !o.cancelled && !openHouseOver(o)).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))
  if (!list.length) return null
  return (
    <Card className="p-5">
      <p className="open-houses-panel-upcoming-open-houses-text"><CalendarDays className="open-houses-panel-calendar-days-icon" /> Upcoming open houses</p>
      <ul className="space-y-3">
        {list.map((o) => {
          const mine = !!user && o.attendees.includes(user.id)
          const full = o.attendees.length >= o.capacity
          return (
            <li key={o.id} className="open-houses-panel-registered-item">
              <p className="font-semibold">{formatDate(o.date)} · {formatTime(o.start)} – {formatTime(o.end)}</p>
              <p className="open-houses-panel-registered-note"><Users className="size-3" /> {o.attendees.length} / {o.capacity} registered</p>
              {o.notes && <p className="open-houses-panel-text">{o.notes}</p>}
              <div className="mt-2">
                {!user ? <Link to="/login" className="open-houses-panel-sign-register-link">Sign in to register</Link>
                  : user.role !== 'buyer' ? <span className="open-houses-panel-registration-buyer-tenant-label">Registration is for Buyer/Tenant accounts</span>
                  : mine ? <Button size="sm" variant="outline" onClick={() => report(unregister(o.id))}>Cancel registration</Button>
                  : <Button size="sm" variant="teal" disabled={full} onClick={() => report(register(o.id), 'You are registered', 'The host has been notified.')}>{full ? 'Full' : 'Register'}</Button>}
              </div>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

export function RentalApplicationDialog({ property, open, onOpenChange }: { property: Property; open: boolean; onOpenChange: (v: boolean) => void }) {
  const submit = useStore((s) => s.submitApplication)
  const [f, setF] = useState({ monthlyIncome: '', moveInDate: [isoDate(addDays(30)), property.availableFrom].sort().at(-1)!, occupants: '1', hasPets: false, employer: '', message: '' })
  const ratio = +f.monthlyIncome ? property.price / +f.monthlyIncome : 0
  const send = () => {
    const r = submit({ propertyId: property.id, monthlyIncome: +f.monthlyIncome, moveInDate: f.moveInDate, occupants: +f.occupants, hasPets: f.hasPets, employer: f.employer.trim(), message: f.message.trim() })
    if (report(r, 'Application submitted', 'The landlord will review it; track it under My Rental.')) onOpenChange(false)
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Apply to rent" description={`${property.title} · ${formatUSD(property.price)}/mo`}
      footer={<><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button variant="gold" onClick={send}>Submit application</Button></>}>
      <div className="rental-application-dialog-grid">
        <Field label="Gross monthly income (USD)" hint={ratio ? `Rent is ${(ratio * 100).toFixed(0)}% of income${ratio > 0.33 ? '; many landlords look for 30% or less' : ''}` : undefined}><Input type="number" min={0} value={f.monthlyIncome} onChange={(e) => setF({ ...f, monthlyIncome: e.target.value })} /></Field>
        <Field label="Desired move-in date"><Input type="date" value={f.moveInDate} onChange={(e) => setF({ ...f, moveInDate: e.target.value })} /></Field>
        <Field label="Occupants"><Input type="number" min={1} max={12} value={f.occupants} onChange={(e) => setF({ ...f, occupants: e.target.value })} /></Field>
        <Field label="Employer"><Input value={f.employer} onChange={(e) => setF({ ...f, employer: e.target.value })} /></Field>
        <div className="sm:col-span-2"><Checkbox id="pets" label="I have pets" checked={f.hasPets} onChange={(v) => setF({ ...f, hasPets: v })} />{property.rental && !property.rental.petsAllowed && <p className="rental-application-dialog-home-does-not-note">This home does not accept pets.</p>}</div>
        <Field label="Message to landlord" className="sm:col-span-2"><Textarea value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></Field>
      </div>
      <p className="rental-application-dialog-demo-application-credit-note">Demo application: no credit or background check is performed, and no personal financial documents are collected.</p>
    </Dialog>
  )
}
