import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeft, Bath, BedDouble, CalendarCheck2, CalendarDays, Car, Check, ChevronLeft, ChevronRight, Expand, GitCompare, HandCoins, Heart, Home, Landmark,
  MapPin, Maximize, MessageSquare, Phone, Receipt, Ruler, Share2, ShieldAlert, Star, X,
} from 'lucide-react'
import { toast } from 'sonner'
import { useCurrentUser, useStore, useUserById } from '@/store/useStore'
import { SmartImage } from '@/components/ui/SmartImage'
import { Button } from '@/components/ui/button'
import { Avatar, Badge, Card, EmptyState, StatusBadge } from '@/components/ui/misc'
import { PropertyMap } from '@/components/property/LazyMap'
import { PropertyCard, useSaveToggle } from '@/components/property/PropertyCard'
import { ContactAgentDialog, OfferDialog, ViewingDialog } from '@/components/property/ActionDialogs'
import { cn, formatDate, formatNumber, formatUSD, priceLabel } from '@/lib/utils'
import { estimateValue } from '@/lib/ai/valuation'
import { LEAD_PAINT_YEAR } from '@/types'
import type { Property } from '@/types'
import { canManageProperty, canViewProperty } from '@/lib/permissions'
import { canSeeSeller } from '@/lib/scope'
import { useDb } from '@/store/useScoped'
import { AssignAgentDialog } from '@/components/property/AssignAgentDialog'
import { OpenHousesPanel, PriceHistory, RentalApplicationDialog, priceChange } from '@/components/property/PropertyExtras'

function Gallery({ p }: { p: Property }) {
  const [idx, setIdx] = useState(0)
  const [lightbox, setLightbox] = useState(false)
  const n = p.images.length
  const go = (d: number) => setIdx((i) => (i + d + n) % n)
  useEffect(() => {
    if (!lightbox) return
    const on = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
      if (e.key === 'Escape') setLightbox(false)
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  })
  return (
    <>
      <div className="grid gap-2 md:grid-cols-4 md:grid-rows-2" style={{ height: 'min(68vh, 560px)' }}>
        <button onClick={() => setLightbox(true)} className="group relative overflow-hidden rounded-2xl md:col-span-2 md:row-span-2" aria-label="Open photo gallery">
          <SmartImage src={p.images[idx]} alt={`${p.title} — photo ${idx + 1}`} className="h-full w-full transition duration-700 group-hover:scale-[1.02]" eager />
          <span className="absolute right-4 bottom-4 flex items-center gap-1.5 rounded-full bg-navy-950/70 px-3 py-1.5 text-xs font-bold text-white backdrop-blur"><Expand className="size-3.5" /> {idx + 1} / {n}</span>
        </button>
        {p.images.slice(1, 5).map((src, i) => (
          <button key={src + i} onClick={() => { setIdx(i + 1); setLightbox(true) }} className="group relative hidden overflow-hidden rounded-2xl md:block" aria-label={`Open photo ${i + 2}`}>
            <SmartImage src={src} alt={`${p.title} — photo ${i + 2}`} className="h-full w-full transition duration-700 group-hover:scale-105" />
          </button>
        ))}
      </div>
      <div className="mt-2 flex gap-2 overflow-x-auto pb-1 md:hidden">
        {p.images.map((src, i) => (
          <button key={src + i} onClick={() => setIdx(i)} className={cn('h-14 w-20 shrink-0 overflow-hidden rounded-lg ring-2', i === idx ? 'ring-gold-400' : 'ring-transparent')} aria-label={`Show photo ${i + 1}`}>
            <SmartImage src={src} alt="" className="h-full w-full" />
          </button>
        ))}
      </div>
      <AnimatePresence>
        {lightbox && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[60] flex flex-col bg-navy-950/95 backdrop-blur" role="dialog" aria-modal aria-label="Photo gallery">
            <div className="flex items-center justify-between p-4 text-white">
              <p className="text-sm font-semibold">{p.title} · {idx + 1} / {n}</p>
              <Button variant="glass" size="icon" onClick={() => setLightbox(false)} aria-label="Close gallery"><X /></Button>
            </div>
            <div className="relative flex flex-1 items-center justify-center px-4">
              <Button variant="glass" size="icon" className="absolute left-4 z-10" onClick={() => go(-1)} aria-label="Previous photo"><ChevronLeft /></Button>
              <AnimatePresence mode="wait">
                <motion.div key={idx} initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className="h-[70vh] w-full max-w-5xl">
                  <SmartImage src={p.images[idx]} alt={`${p.title} — photo ${idx + 1}`} className="h-full w-full rounded-xl" />
                </motion.div>
              </AnimatePresence>
              <Button variant="glass" size="icon" className="absolute right-4 z-10" onClick={() => go(1)} aria-label="Next photo"><ChevronRight /></Button>
            </div>
            <div className="flex justify-center gap-2 p-4">
              {p.images.map((src, i) => (
                <button key={src + i} onClick={() => setIdx(i)} className={cn('h-14 w-20 overflow-hidden rounded-lg ring-2 transition', i === idx ? 'ring-gold-400' : 'opacity-50 ring-transparent hover:opacity-100')} aria-label={`Photo ${i + 1}`}>
                  <SmartImage src={src} alt="" className="h-full w-full" />
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

export default function PropertyDetails() {
  const { id } = useParams()
  const nav = useNavigate()
  const user = useCurrentUser()
  const rawProperty = useStore((s) => s.properties.find((p) => p.id === id))
  const users = useStore((s) => s.users)
  // Draft / Under Review / Rejected listings are only visible to their owner, agent team or an admin
  const property = rawProperty && canViewProperty(users, user, rawProperty) ? rawProperty : undefined
  const all = useStore((s) => s.properties)
  const viewProperty = useStore((s) => s.viewProperty)
  const saved = useStore((s) => (user && id ? (s.saved[user.id] ?? []).includes(id) : false))
  const inCompare = useStore((s) => (id ? s.compare.includes(id) : false))
  const toggleCompare = useStore((s) => s.toggleCompare)
  const agent = useUserById(property?.agentId)
  const seller = useUserById(property?.sellerId)
  const onSave = useSaveToggle()
  const db = useDb()
  const [assign, setAssign] = useState(false)
  const [dlg, setDlg] = useState<null | 'view' | 'offer' | 'contact' | 'apply'>(null)

  useEffect(() => { if (id) viewProperty(id) }, [id, viewProperty])

  const related = useMemo(() => {
    if (!property) return []
    return all
      .filter((p) => p.id !== property.id && p.status === 'Active' && p.listingType === property.listingType)
      .map((p) => ({ p, s: (p.city === property.city ? 3 : 0) + (p.category === property.category ? 2 : 0) + (Math.abs(p.price - property.price) / property.price < 0.35 ? 2 : 0) }))
      .sort((a, b) => b.s - a.s)
      .slice(0, 3)
      .map((x) => x.p)
  }, [all, property])

  if (!property)
    return <div className="mx-auto max-w-3xl px-5 py-24"><Card><EmptyState title="Property not found" description={rawProperty ? 'This listing is not publicly available (it may be a draft, awaiting approval, or rejected).' : 'This listing may have been removed or is no longer available.'} action={<Link to="/properties"><Button>Browse properties</Button></Link>} /></Card></div>

  const p = property
  const manager = canManageProperty(users, user, p)
  const showSeller = canSeeSeller(db, user, p)
  const live = p.status === 'Active' || p.status === 'Pending'
  const requireBuyer = (action: 'view' | 'offer' | 'apply') => {
    if (!user) { toast('Please sign in to continue', { action: { label: 'Sign in', onClick: () => nav('/login', { state: { from: `/property/${p.id}` } }) } }); return }
    if (user.role !== 'buyer') { toast.error('Switch to a Buyer/Tenant account to ' + (action === 'view' ? 'request viewings' : action === 'apply' ? 'apply for rentals' : 'submit offers') + '.'); return }
    if (p.status !== 'Active' && action !== 'view') { toast.error(`This listing is ${p.status.toLowerCase()} and not accepting ${action === 'apply' ? 'applications' : 'offers'}.`); return }
    if (action === 'view' && !['Active', 'Pending'].includes(p.status)) { toast.error('Viewings are only available for active listings.'); return }
    setDlg(action)
  }
  const pc = priceChange(p)
  const share = async () => {
    const url = window.location.href
    try {
      if (navigator.share) await navigator.share({ title: p.title, text: `${p.title} — ${priceLabel(p.price, p.listingType)}`, url })
      else { await navigator.clipboard.writeText(url); toast.success('Link copied to clipboard') }
    } catch { /* user cancelled share */ }
  }
  const val = p.listingType === 'sale' ? estimateValue({ city: p.city, category: p.category, sqft: p.sqft, beds: p.beds, baths: p.baths, yearBuilt: p.yearBuilt, amenities: p.amenities }) : null
  const monthly = p.listingType === 'sale' ? (() => { const loan = p.price * 0.8, r = 0.068 / 12; return (loan * r) / (1 - Math.pow(1 + r, -360)) + p.propertyTax / 12 + (p.hoaFee ?? 0) })() : p.price

  const specs = [
    [BedDouble, 'Bedrooms', p.beds], [Bath, 'Bathrooms', p.baths], [Maximize, 'Living area', `${formatNumber(p.sqft)} sq ft`], [Ruler, 'Lot size', p.lotSqft ? `${formatNumber(p.lotSqft)} sq ft` : 'N/A'],
    [CalendarDays, 'Year built', p.yearBuilt], [Car, 'Garage', p.garage ? `${p.garage}-car` : 'None'], [Home, 'Property type', p.category], [Landmark, 'Price / sq ft', `$${Math.round(p.price / p.sqft)}`],
  ] as const

  return (
    <div className="mx-auto max-w-7xl px-5 py-8 lg:px-8">
      <button onClick={() => nav(-1)} className="mb-5 flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-fg"><ArrowLeft className="size-4" /> Back to results</button>
      <Gallery p={p} />

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-8">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={p.listingType === 'rent' ? 'teal' : 'gold'}>{p.listingType === 'rent' ? 'For Rent' : 'For Sale'}</Badge>
              <StatusBadge status={p.status} />
              <Badge>{p.category}</Badge>
              <span className="text-xs text-muted">{formatNumber(p.views)} views · Listed {formatDate(p.createdAt)}</span>
            </div>
            <h1 className="mt-3 text-3xl leading-tight font-semibold sm:text-[40px]">{p.title}</h1>
            <p className="mt-2 flex items-center gap-1.5 text-muted"><MapPin className="size-4 text-gold-500" /> {p.address}, {p.city}, {p.state} {p.zip}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => onSave(p)} aria-pressed={saved}><Heart className={cn(saved && 'fill-red-500 text-red-500')} /> {saved ? 'Saved' : 'Save'}</Button>
              <Button variant="outline" onClick={share}><Share2 /> Share</Button>
              <Button variant={inCompare ? 'gold' : 'outline'} onClick={() => { const r = toggleCompare(p.id); if (r.ok) toast.success(r.message); else toast.error(r.error) }}><GitCompare /> {inCompare ? 'In comparison' : 'Compare'}</Button>
              {inCompare && <Link to="/compare"><Button variant="link">Open comparison →</Button></Link>}
            </div>
          </div>

          <Card className="grid grid-cols-2 gap-px overflow-hidden bg-[var(--border)] sm:grid-cols-4">
            {specs.map(([Icon, label, v]) => (
              <div key={label} className="surface p-4">
                <Icon className="size-5 text-gold-500" />
                <p className="mt-2 text-[11px] font-bold tracking-wider text-muted uppercase">{label}</p>
                <p className="mt-0.5 font-bold">{v}</p>
              </div>
            ))}
          </Card>

          <section>
            <h2 className="mb-3 text-2xl font-semibold">About this home</h2>
            <p className="leading-relaxed text-muted">{p.description}</p>
            <p className="mt-3 text-sm"><b>Available from:</b> {formatDate(p.availableFrom)}</p>
            {p.videos?.[0] && /^https?:\/\//i.test(p.videos[0]) && <a href={p.videos[0]} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm font-bold text-gold-700 underline dark:text-gold-300">Watch the video tour</a>}
          </section>

          {p.listingType === 'rent' && p.rental && (
            <section>
              <h2 className="mb-3 text-2xl font-semibold">Rental terms</h2>
              <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
                {[['Security deposit', formatUSD(p.rental.deposit)], ['Lease term', `${p.rental.leaseMonths} months`], ['Pets', p.rental.petsAllowed ? 'Allowed' : 'Not allowed'], ['Furnished', p.rental.furnished ? 'Yes' : 'No'], ['Utilities', p.rental.utilitiesIncluded ? 'Included' : 'Paid by tenant']].map(([k, v]) => <div key={k} className="rounded-xl surface-2 p-3"><p className="text-[11px] text-muted">{k}</p><p className="font-semibold">{v}</p></div>)}
              </div>
            </section>
          )}

          {p.yearBuilt < LEAD_PAINT_YEAR && (
            <section className="rounded-2xl border border-amber-300 bg-amber-50/70 p-5 dark:bg-amber-500/5">
              <p className="flex items-center gap-2 font-bold"><ShieldAlert className="size-4 text-amber-600" /> Lead-based paint disclosure · built {p.yearBuilt}</p>
              {p.leadPaint ? (
                <p className="mt-1 text-sm">{p.leadPaint.status === 'known' ? <><b>Known lead-based paint or hazards:</b> {p.leadPaint.notes}</> : <><b>No known lead-based paint or hazards.</b> {p.leadPaint.notes ?? ''}</>} <span className="text-xs text-muted">(disclosed {formatDate(p.leadPaint.disclosedAt)})</span></p>
              ) : <p className="mt-1 text-sm">The seller has not completed the disclosure yet.</p>}
              <p className="mt-2 text-xs text-muted">Homes built before 1978 may contain lead-based paint. Under federal law buyers and tenants receive this disclosure and the EPA pamphlet "Protect Your Family From Lead in Your Home" before signing, and buyers may have a 10-day period for a lead inspection.</p>
            </section>
          )}

          <section>
            <h2 className="mb-4 text-2xl font-semibold">Amenities & features</h2>
            <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
              {p.amenities.map((a) => <div key={a} className="flex items-center gap-2 rounded-xl surface-2 px-3 py-2.5 text-sm font-semibold"><Check className="size-4 text-teal-600" /> {a}</div>)}
            </div>
          </section>

          <section className="grid gap-4 sm:grid-cols-3">
            <Card className="p-5"><Receipt className="size-5 text-gold-500" /><p className="mt-2 text-xs font-bold text-muted uppercase">HOA fees</p><p className="mt-1 text-lg font-bold">{p.hoaFee ? `${formatUSD(p.hoaFee)}/mo` : 'No HOA'}</p></Card>
            <Card className="p-5"><Landmark className="size-5 text-gold-500" /><p className="mt-2 text-xs font-bold text-muted uppercase">Property tax</p><p className="mt-1 text-lg font-bold">{p.propertyTax ? `${formatUSD(p.propertyTax)}/yr` : 'Paid by owner'}</p></Card>
            <Card className="p-5"><HandCoins className="size-5 text-gold-500" /><p className="mt-2 text-xs font-bold text-muted uppercase">{p.listingType === 'sale' ? 'Est. monthly cost' : 'Monthly rent'}</p><p className="mt-1 text-lg font-bold">{formatUSD(monthly)}</p>{p.listingType === 'sale' && <p className="text-[11px] text-muted">20% down, 6.8% 30-yr (illustrative), incl. tax & HOA</p>}</Card>
          </section>

          {val && (
            <Card className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-bold">Illustrative value estimate</p><Badge tone="gold">Simulated · not an appraisal</Badge></div>
              <p className="mt-2 text-sm text-muted">Our deterministic demo model estimates <b className="text-fg">{formatUSD(val.value)}</b> (range {formatUSD(val.low)} – {formatUSD(val.high)}). The list price is {Math.abs(((p.price - val.value) / val.value) * 100).toFixed(1)}% {p.price >= val.value ? 'above' : 'below'} this estimate.</p>
            </Card>
          )}

          <section>
            <h2 className="mb-4 text-2xl font-semibold">Location</h2>
            <PropertyMap properties={[p]} height={340} single />
            <p className="mt-2 text-xs text-muted">Map data © OpenStreetMap contributors. Location shown is approximate for demo listings.</p>
          </section>
        </div>

        <aside className="space-y-5 lg:sticky lg:top-24 lg:h-fit">
          <Card className="p-6">
            <p className="text-sm text-muted">{p.listingType === 'rent' ? 'Monthly rent' : 'List price'}</p>
            <p className="font-display text-4xl font-semibold">{priceLabel(p.price, p.listingType)}</p>
            {pc && <p className={cn('mt-1 text-sm font-semibold', pc.diff < 0 ? 'text-teal-600' : 'text-amber-600')}>{pc.diff < 0 ? 'Price reduced' : 'Price increased'} {formatUSD(Math.abs(pc.diff))} ({Math.abs(pc.pct).toFixed(1)}%), was {formatUSD(pc.prev)}</p>}
            {p.status !== 'Active' && <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">{p.status === 'Pending' ? 'Under contract: not accepting new offers.' : `Status: ${p.status}. Not open for offers.`}</p>}
            {manager ? (
              <div className="mt-5 grid gap-2">
                <p className="rounded-lg surface-2 px-3 py-2 text-xs text-muted">{user?.role === 'admin' ? 'Administrator view' : user?.role === 'seller' ? 'This is your listing' : 'You are the assigned agent'}</p>
                {p.status !== 'Sold' && <Link to={`/dashboard/listings/${p.id}/edit`}><Button size="lg" variant="outline" className="w-full">Edit listing</Button></Link>}
                {user?.role === 'admin' && p.status !== 'Sold' && <Button size="lg" onClick={() => setAssign(true)}>{p.agentId ? 'Reassign agent' : 'Assign agent'}</Button>}
              </div>
            ) : live && (
              <div className="mt-5 grid gap-2">
                <Button size="lg" onClick={() => requireBuyer('view')}><CalendarCheck2 /> Request a viewing</Button>
                {p.listingType === 'rent'
                  ? <Button size="lg" variant="gold" onClick={() => requireBuyer('apply')}><HandCoins /> Apply to rent</Button>
                  : <Button size="lg" variant="gold" onClick={() => requireBuyer('offer')}><HandCoins /> Submit an offer</Button>}
                <Button size="lg" variant="outline" onClick={() => setDlg('contact')}><MessageSquare /> Contact agent</Button>
              </div>
            )}
          </Card>
          {agent && (
            <Card className="p-5">
              <p className="mb-3 text-xs font-bold tracking-wider text-muted uppercase">Listing agent</p>
              <Link to={`/agents/${agent.id}`} className="flex items-center gap-3">
                <Avatar name={agent.name} size={52} />
                <div>
                  <p className="font-bold hover:text-gold-600">{agent.name}</p>
                  <p className="text-xs text-muted">{agent.title} · {agent.company}</p>
                  <p className="mt-0.5 flex items-center gap-1 text-xs"><Star className="size-3 fill-gold-400 text-gold-400" /> {agent.licenseState ?? agent.state} licensed · {agent.dealsClosed ?? 0} deals</p>
                </div>
              </Link>
              <a href={`tel:${agent.phone.replace(/\D/g, '')}`} className="mt-4 flex items-center gap-2 text-sm font-semibold"><Phone className="size-4 text-gold-500" /> {agent.phone}</a>
              <p className="mt-1 text-xs text-muted">License {agent.license}</p>
            </Card>
          )}
          <OpenHousesPanel property={p} />
          <PriceHistory property={p} />
          {seller && (
            <Card className="p-5">
              <p className="mb-3 text-xs font-bold tracking-wider text-muted uppercase">{p.listingType === 'rent' ? 'Landlord' : 'Seller'}</p>
              <div className="flex items-center gap-3"><Avatar name={showSeller ? seller.name : 'P O'} size={40} /><div><p className="font-bold">{showSeller ? seller.name : 'Private owner'}</p><p className="text-xs text-muted">{showSeller ? `${seller.city}, ${seller.state}` : 'Contact the listing agent for anything about this home'}</p></div></div>
            </Card>
          )}
        </aside>
      </div>

      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-6 text-3xl font-semibold">Similar properties</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{related.map((r, i) => <PropertyCard key={r.id} property={r} index={i} />)}</div>
        </section>
      )}

      <AssignAgentDialog property={assign ? p : null} onClose={() => setAssign(false)} />
      <ViewingDialog property={p} open={dlg === 'view'} onOpenChange={(v) => setDlg(v ? 'view' : null)} />
      <OfferDialog property={p} open={dlg === 'offer'} onOpenChange={(v) => setDlg(v ? 'offer' : null)} />
      <ContactAgentDialog property={p} open={dlg === 'contact'} onOpenChange={(v) => setDlg(v ? 'contact' : null)} />
      <RentalApplicationDialog property={p} open={dlg === 'apply'} onOpenChange={(v) => setDlg(v ? 'apply' : null)} />
    </div>
  )
}
