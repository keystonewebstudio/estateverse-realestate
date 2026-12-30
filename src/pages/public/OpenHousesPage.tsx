import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays } from 'lucide-react'
import { openHouseOver, useCurrentUser, useStore } from '@/store/useStore'
import { useScoped } from '@/store/useScoped'
import { Button, buttonVariants } from '@/components/ui/button'
import { Select } from '@/components/ui/form'
import { Badge, Card, EmptyState, PageHeader } from '@/components/ui/misc'
import { SmartImage } from '@/components/ui/SmartImage'
import { report } from '@/lib/feedback'
import { formatDate, formatTime, priceLabel } from '@/lib/utils'
import './OpenHousesPage.css'

// upcoming open houses, visible without signing in
export default function OpenHousesPage() {
  const user = useCurrentUser()
  const { openHouses, properties } = useScoped()
  const register = useStore((s) => s.registerOpenHouse)
  const unregister = useStore((s) => s.unregisterOpenHouse)
  const [city, setCity] = useState('')
  const events = openHouses
    .map((o) => ({ o, p: properties.find((x) => x.id === o.propertyId)! }))
    .filter(({ o, p }) => p?.status === 'Active' && !o.cancelled && !openHouseOver(o))
    .sort((a, b) => (a.o.date + a.o.start).localeCompare(b.o.date + b.o.start))
  const cities = [...new Set(events.map(({ p }) => p.city))].sort()
  const list = events.filter(({ p }) => !city || p.city === city)
  return (
    <div className="open-houses-page">
      <PageHeader eyebrow="Events" title="Open houses" description="Visit homes in person. Pick a date and register, it's free."
        actions={cities.length > 1 && <Select value={city} onChange={(e) => setCity(e.target.value)} aria-label="City"><option value="">All cities</option>{cities.map((c) => <option key={c}>{c}</option>)}</Select>} />
      {list.length === 0 ? (
        <Card><EmptyState icon={CalendarDays} title="No upcoming open houses" description="New dates show here as soon as an agent or seller schedules one." action={<Link to="/properties" className={buttonVariants()}>Browse properties</Link>} /></Card>
      ) : (
        <div className="open-houses-page-grid">
          {list.map(({ o, p }) => {
            const mine = !!user && o.attendees.includes(user.id)
            const full = o.attendees.length >= o.capacity
            return (
              <Card key={o.id} className="open-houses-page-card">
                <Link to={`/property/${p.id}`}><SmartImage src={p.images[0]} alt={p.title} className="open-houses-page-image" /></Link>
                <div className="open-houses-page-body">
                  <p className="open-houses-page-date">{formatDate(o.date)} · {formatTime(o.start)} – {formatTime(o.end)}</p>
                  <Link to={`/property/${p.id}`} className="open-houses-page-title">{p.title}</Link>
                  <p className="open-houses-page-note">{p.address}, {p.city}, {p.state} {p.zip}</p>
                  <p className="open-houses-page-price">{priceLabel(p.price, p.listingType)} <Badge tone="teal">{o.attendees.length}/{o.capacity} registered</Badge></p>
                  {o.notes && <p className="open-houses-page-note">{o.notes}</p>}
                  <div className="open-houses-page-action">
                    {!user ? <Link to="/login" state={{ from: '/open-houses' }} className={buttonVariants({ variant: 'outline', size: 'sm' })}>Sign in to register</Link>
                      : user.role !== 'buyer' ? <span className="open-houses-page-note">Registration is for Buyer/Tenant accounts</span>
                      : mine ? <Button size="sm" variant="outline" onClick={() => report(unregister(o.id))}>Cancel registration</Button>
                      : <Button size="sm" variant="teal" disabled={full} onClick={() => report(register(o.id))}>{full ? 'Full' : 'Register'}</Button>}
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
