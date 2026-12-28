import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Reorder } from 'framer-motion'
import { toast } from 'sonner'
import { Building2, Edit3, Eye, ImagePlus, Mail, MessageSquare, Plus, Reply, Trash2, Users, Video, X } from 'lucide-react'
import { useCurrentUser, useStore } from '@/store/useStore'
import { useScoped } from '@/store/useScoped'
import { Button, buttonVariants } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/dialog'
import { Field, Input, Select, Textarea } from '@/components/ui/form'
import { Avatar, Badge, Card, CardHeader, EmptyState, PageHeader, Segmented, StatusBadge, Table, Td, Th } from '@/components/ui/misc'
import { SmartImage } from '@/components/ui/SmartImage'
import { AMENITIES, CITY_COORDS, cn, formatDate, formatNumber, isoDate, priceLabel, timeAgo, US_STATES } from '@/lib/utils'
import { gallery } from '@/data/images'
import { report } from '@/lib/feedback'
import { canManageProperty, isWorkingAgent, listingTransitions } from '@/lib/permissions'
import { LEAD_PAINT_YEAR } from '@/types'
import type { ListingStatus, Property, PropertyCategory } from '@/types'

/* =================== LISTINGS =================== */
export function Listings() {
  const user = useCurrentUser()!
  const { managedProperties: mine, offers, inquiries } = useScoped()
  const setStatus = useStore((s) => s.setPropertyStatus)
  const del = useStore((s) => s.deleteProperty)
  const users = useStore((s) => s.users)
  const requireApproval = useStore((s) => s.config.requireListingApproval)
  const [f, setF] = useState<'all' | ListingStatus>('all')
  const [delId, setDelId] = useState<string | null>(null)
  const actionLabel = (from: ListingStatus, to: ListingStatus) =>
    to === 'Under Review' ? (from === 'Rejected' ? 'Resubmit for review' : 'Submit for review') : to === 'Draft' ? (from === 'Under Review' ? 'Withdraw to draft' : 'Unpublish to draft') : to === 'Active' ? (from === 'Pending' ? 'Back on market' : 'Publish') : to === 'Pending' ? 'Mark under contract' : `Mark ${to.toLowerCase()}`
  const list = mine.filter((p) => f === 'all' || p.status === f)
  const statuses: ListingStatus[] = ['Active', 'Pending', 'Under Review', 'Draft', 'Sold', 'Rented', 'Rejected']
  return (
    <div>
      <PageHeader eyebrow={user.role === 'agent' ? 'Portfolio' : 'Listings'} title={user.role === 'agent' ? 'My Properties' : 'My Listings'} description={user.role === 'agent' ? 'Properties the administrator assigned to you. You can only see and work on these.' : 'Manage listing status, edit details, or remove listings. The administrator assigns an agent and approves each new listing.'}
        actions={user.role === 'seller' && <Link to="/dashboard/listings/new" className={buttonVariants({ variant: 'gold' })}><Plus /> Add property</Link>} />
      <div className="mb-5 flex flex-wrap gap-2">
        {(['all', ...statuses] as const).map((s) => {
          const c = s === 'all' ? mine.length : mine.filter((p) => p.status === s).length
          if (s !== 'all' && !c) return null
          return <button key={s} onClick={() => setF(s)} className={cn('rounded-full border px-3 py-1.5 text-xs font-bold', f === s ? 'border-navy-900 bg-navy-900 text-white dark:border-gold-400 dark:bg-gold-400 dark:text-navy-950' : 'border-line')}>{s === 'all' ? 'All' : s} ({c})</button>
        })}
      </div>
      {list.length === 0 ? (
        <Card><EmptyState icon={Building2} title={user.role === 'agent' ? 'No properties assigned to you yet' : 'No listings yet'} description={user.role === 'agent' ? 'The administrator assigns properties. You get a notification when one is assigned.' : 'Create your first listing; it will appear in the marketplace once approved.'} action={user.role === 'seller' && <Link to="/dashboard/listings/new"><Button>Add property</Button></Link>} /></Card>
      ) : (
        <div className="grid gap-4">
          {list.map((p) => (
            <Card key={p.id} className="flex flex-col gap-4 p-4 md:flex-row md:items-center">
              <SmartImage src={p.images[0]} alt={p.title} className="h-32 w-full shrink-0 rounded-xl md:h-24 md:w-36" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2"><Link to={`/property/${p.id}`} className="font-bold hover:text-gold-600">{p.title}</Link><StatusBadge status={p.status} /></div>
                <p className="truncate text-xs text-muted">{p.address}, {p.city}, {p.state} {p.zip}</p>
                <p className="mt-1 text-sm"><b>{priceLabel(p.price, p.listingType)}</b> <span className="text-muted">· {p.beds} bd · {p.baths} ba · {formatNumber(p.sqft)} sq ft</span></p>
                {p.status === 'Rejected' && p.rejectionReason && <p className="mt-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs text-red-700 dark:bg-red-500/10 dark:text-red-300">Rejected by admin: {p.rejectionReason}. Edit the listing, then resubmit.</p>}
                {p.status === 'Under Review' && <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">Awaiting administrator approval; not visible in the marketplace yet.</p>}
                {p.status === 'Draft' && <p className="mt-1 text-xs text-muted">Draft: not visible to buyers.</p>}
                <p className="mt-1 text-xs">{user.role === 'agent' ? <>Owner: <b>{users.find((u) => u.id === p.sellerId)?.name}</b></> : p.agentId ? <>Agent: <b>{users.find((u) => u.id === p.agentId)?.name}</b></> : <span className="text-amber-700 dark:text-amber-300">No agent yet{p.preferredAgentId ? ` (you asked for ${users.find((u) => u.id === p.preferredAgentId)?.name})` : ''}; the administrator assigns one.</span>}</p>
                <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted">
                  <span className="flex items-center gap-1"><Eye className="size-3.5" /> {formatNumber(p.views)} views</span>
                  <span>{offers.filter((o) => o.propertyId === p.id).length} offers</span>
                  <span>{inquiries.filter((i) => i.propertyId === p.id).length} inquiries</span>
                  <span>Listed {formatDate(p.createdAt)}</span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(() => {
                  const next = listingTransitions(users, user, p, requireApproval)
                  return next.length ? (
                    <Select value="" onChange={(e) => { if (e.target.value) report(setStatus(p.id, e.target.value as ListingStatus)) }} className="h-9 w-48 text-xs" aria-label={`Change status of ${p.title}`}>
                      <option value="">Change status…</option>
                      {next.map((s) => <option key={s} value={s}>{actionLabel(p.status, s)}</option>)}
                    </Select>
                  ) : <span className="text-xs text-muted">Final status</span>
                })()}
                <Link to={`/dashboard/listings/${p.id}/edit`}><Button size="icon" variant="outline" aria-label="Edit listing"><Edit3 /></Button></Link>
                {(user.role === 'seller' && p.sellerId === user.id) && <Button size="icon" variant="outline" onClick={() => setDelId(p.id)} aria-label="Delete listing"><Trash2 /></Button>}
              </div>
            </Card>
          ))}
        </div>
      )}
      <ConfirmDialog open={!!delId} onOpenChange={(v) => !v && setDelId(null)} title="Delete this listing?" description="The listing will be removed from the marketplace and all dashboards. This cannot be undone." danger confirmLabel="Delete listing" onConfirm={() => { report(del(delId!)) }} />
    </div>
  )
}

/* =================== LISTING FORM =================== */
const schema = z.object({
  title: z.string().min(6, 'Title should be at least 6 characters').max(80),
  description: z.string().min(40, 'Describe the property in at least 40 characters'),
  category: z.enum(['House', 'Condo', 'Townhouse', 'Apartment', 'Villa', 'Loft']),
  listingType: z.enum(['sale', 'rent']),
  price: z.coerce.number().min(100, 'Enter a price in USD').max(200_000_000),
  address: z.string().min(5, 'Enter a street address'),
  city: z.string().min(2, 'Enter a city'),
  state: z.string().length(2, 'Select a state'),
  zip: z.string().regex(/^\d{5}$/, 'ZIP must be 5 digits'),
  beds: z.coerce.number().int().min(0).max(20),
  baths: z.coerce.number().min(0.5, 'At least 0.5 baths').max(20),
  sqft: z.coerce.number().min(200, 'Living area must be at least 200 sq ft').max(50000),
  lotSqft: z.coerce.number().min(0).max(5_000_000),
  yearBuilt: z.coerce.number().int().min(1800, 'Year must be 1800 or later').max(new Date().getFullYear() + 2, 'Year is in the future'),
  garage: z.coerce.number().int().min(0).max(10),
  hoaFee: z.coerce.number().min(0).max(20000),
  propertyTax: z.coerce.number().min(0).max(2_000_000),
  availableFrom: z.string().min(1, 'Choose a date'),
  preferredAgentId: z.string().optional(),
  deposit: z.coerce.number().min(0).max(500_000),
  leaseMonths: z.coerce.number().int('Whole months only').min(1, 'At least 1 month').max(36, 'At most 36 months'),
  petsAllowed: z.boolean(),
  furnished: z.boolean(),
  utilitiesIncluded: z.boolean(),
  video: z.string().regex(/^https?:\/\/\S+\.\S+/i, 'Enter a link starting with https://').or(z.literal('')),
}).superRefine((d, c) => {
  if (d.listingType === 'rent' && d.price > 100_000) c.addIssue({ code: 'custom', path: ['price'], message: 'Monthly rent can be at most $100,000' })
  if (d.listingType === 'sale' && d.price < 10_000) c.addIssue({ code: 'custom', path: ['price'], message: 'Sale price must be at least $10,000' })
})
type FormIn = z.input<typeof schema>
type FormOut = z.output<typeof schema>

const compress = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => {
      const img = new Image()
      img.onload = () => {
        const max = 1200
        const scale = Math.min(1, max / img.width)
        const c = document.createElement('canvas')
        c.width = Math.round(img.width * scale)
        c.height = Math.round(img.height * scale)
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
        resolve(c.toDataURL('image/jpeg', 0.72))
      }
      img.onerror = reject
      img.src = r.result as string
    }
    r.readAsDataURL(file)
  })

export function ListingForm() {
  const { id } = useParams()
  const user = useCurrentUser()!
  const existing = useStore((s) => s.properties.find((p) => p.id === id))
  const users = useStore((s) => s.users)
  const add = useStore((s) => s.addProperty)
  const update = useStore((s) => s.updateProperty)
  const nav = useNavigate()
  const agents = users.filter(isWorkingAgent)
  const standing = agents.find((a) => a.id === user.assignedAgentId)?.id
  const [leadPaint, setLeadPaint] = useState<{ status: '' | 'none-known' | 'known'; notes: string }>({ status: existing?.leadPaint?.status ?? '', notes: existing?.leadPaint?.notes ?? '' })
  const [images, setImages] = useState<string[]>(existing?.images ?? [])
  const [amenities, setAmenities] = useState<string[]>(existing?.amenities ?? [])
  const [uploading, setUploading] = useState(false)
  const [mode, setMode] = useState<'draft' | 'submit'>('submit')
  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(schema),
    defaultValues: existing
      ? { ...existing, hoaFee: existing.hoaFee ?? 0, video: existing.videos?.[0] ?? '', preferredAgentId: existing.preferredAgentId ?? '', deposit: existing.rental?.deposit ?? (existing.listingType === 'rent' ? existing.price : 0), leaseMonths: existing.rental?.leaseMonths ?? 12, petsAllowed: existing.rental?.petsAllowed ?? existing.amenities.includes('Pet Friendly'), furnished: !!existing.rental?.furnished, utilitiesIncluded: !!existing.rental?.utilitiesIncluded }
      : { category: 'House', listingType: 'sale', state: '', beds: 3, baths: 2, garage: 1, lotSqft: 0, hoaFee: 0, propertyTax: 0, yearBuilt: 2015, availableFrom: isoDate(new Date()), preferredAgentId: '', video: '', deposit: 0, leaseMonths: 12, petsAllowed: false, furnished: false, utilitiesIncluded: false },
  })
  if (id && !existing) return <Card><EmptyState title="Listing not found" action={<Link to="/dashboard/listings"><Button>Back to listings</Button></Link>} /></Card>
  if (existing && !canManageProperty(users, user, existing)) return <Card><EmptyState title="You can't edit this listing" /></Card>

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return
    const arr = [...files].filter((f) => f.type.startsWith('image/'))
    if (images.length + arr.length > 8) return toast.error('Up to 8 images per listing in this demo')
    setUploading(true)
    try {
      const urls = await Promise.all(arr.map(compress))
      setImages((x) => [...x, ...urls])
      toast.success(`${urls.length} image${urls.length > 1 ? 's' : ''} added`)
    } catch { toast.error('One of the images could not be read') }
    setUploading(false)
  }
  const onSubmit = (d: FormOut) => {
    const coords = CITY_COORDS[d.city.trim()] ?? [39.5 + Math.random() * 2, -98 + Math.random() * 4]
    const jitter = () => (Math.random() - 0.5) * 0.06
    const payload = {
      title: d.title, description: d.description, category: d.category as PropertyCategory, listingType: d.listingType, price: d.price, address: d.address, city: d.city.trim(), state: d.state, zip: d.zip,
      beds: d.beds, baths: d.baths, sqft: d.sqft, lotSqft: d.lotSqft, yearBuilt: d.yearBuilt, garage: d.garage, amenities: d.garage > 0 && !amenities.includes('Garage') ? [...amenities, 'Garage'] : amenities,
      hoaFee: d.hoaFee || undefined, propertyTax: d.propertyTax, availableFrom: d.availableFrom, preferredAgentId: d.preferredAgentId || undefined, videos: d.video ? [d.video] : [],
      rental: d.listingType === 'rent' ? { deposit: d.deposit, leaseMonths: d.leaseMonths, petsAllowed: d.petsAllowed, furnished: d.furnished, utilitiesIncluded: d.utilitiesIncluded } : undefined,
      images: images.length ? images : gallery(Math.floor(Math.random() * 16)),
      leadPaint: d.yearBuilt < LEAD_PAINT_YEAR && leadPaint.status ? { status: leadPaint.status, notes: leadPaint.notes.trim() || undefined, disclosedAt: existing?.leadPaint?.disclosedAt ?? new Date().toISOString() } : undefined,
    }
    try {
      if (existing) {
        const r = update(existing.id, payload)
        if (!report(r)) return
        // a rejected or draft listing can be (re)submitted straight from the edit form
        if (mode === 'submit' && (existing.status === 'Rejected' || existing.status === 'Draft')) report(useStore.getState().setPropertyStatus(existing.id, useStore.getState().config.requireListingApproval ? 'Under Review' : 'Active'))
        nav('/dashboard/listings')
      } else {
        const r = add({ ...payload, sellerId: user.id, lat: coords[0] + jitter(), lng: coords[1] + jitter() }, mode)
        if (report(r)) nav('/dashboard/listings')
      }
    } catch {
      toast.error('Could not save. Browser storage may be full; try fewer or smaller images.')
    }
  }
  const lt = watch('listingType')
  const yearBuilt = Number(watch('yearBuilt')) || 0
  const sec = 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'
  return (
    <div>
      <PageHeader eyebrow="Listing" title={existing ? 'Edit property' : 'Add a new property'} description="All prices in USD; areas in square feet. Fields marked with validation errors must be fixed before saving." />
      {!existing && agents.length === 0 && (
        <Card className="mb-6 border-amber-300 p-5 text-sm">
          <p className="font-bold">No verified agents yet</p>
          <p className="mt-1 text-muted">You can submit now. The administrator assigns a licensed agent to your listing before it goes live, and you'll be told who it is.</p>
        </Card>
      )}
      <form onSubmit={handleSubmit(onSubmit, () => toast.error('Please fix the highlighted fields'))} className="space-y-6" noValidate>
        <Card>
          <CardHeader title="Basics" />
          <div className={cn(sec, 'p-5')}>
            <Field label="Property title" error={errors.title?.message} className="sm:col-span-2 lg:col-span-3"><Input {...register('title')} aria-invalid={!!errors.title} placeholder="e.g. Modern Coastal Residence with Pool" /></Field>
            <Field label="Description" error={errors.description?.message} className="sm:col-span-2 lg:col-span-3"><Textarea rows={4} {...register('description')} aria-invalid={!!errors.description} /></Field>
            <Field label="Category"><Select {...register('category')}>{['House', 'Condo', 'Townhouse', 'Apartment', 'Villa', 'Loft'].map((c) => <option key={c}>{c}</option>)}</Select></Field>
            <Field label="Sale or rent"><Select {...register('listingType')}><option value="sale">For sale</option><option value="rent">For rent</option></Select></Field>
            <Field label={lt === 'rent' ? 'Monthly rent (USD)' : 'Price (USD)'} error={errors.price?.message}><Input type="number" {...register('price')} aria-invalid={!!errors.price} /></Field>
          </div>
        </Card>
        <Card>
          <CardHeader title="Location" />
          <div className={cn(sec, 'p-5')}>
            <Field label="Street address" error={errors.address?.message} className="sm:col-span-2 lg:col-span-3"><Input {...register('address')} aria-invalid={!!errors.address} placeholder="1842 Bayshore Drive" /></Field>
            <Field label="City" error={errors.city?.message} hint="Known metros get accurate map pins"><Input list="cities" {...register('city')} aria-invalid={!!errors.city} /><datalist id="cities">{Object.keys(CITY_COORDS).map((c) => <option key={c} value={c} />)}</datalist></Field>
            <Field label="State" error={errors.state?.message}><Select {...register('state')} aria-invalid={!!errors.state}><option value="">Select</option>{Object.entries(US_STATES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
            <Field label="ZIP code" error={errors.zip?.message}><Input inputMode="numeric" maxLength={5} {...register('zip')} aria-invalid={!!errors.zip} /></Field>
          </div>
        </Card>
        <Card>
          <CardHeader title="Specifications & costs" />
          <div className={cn(sec, 'p-5 lg:grid-cols-4')}>
            <Field label="Bedrooms" error={errors.beds?.message}><Input type="number" {...register('beds')} /></Field>
            <Field label="Bathrooms" error={errors.baths?.message}><Input type="number" step="0.5" {...register('baths')} /></Field>
            <Field label="Living area (sq ft)" error={errors.sqft?.message}><Input type="number" {...register('sqft')} aria-invalid={!!errors.sqft} /></Field>
            <Field label="Lot size (sq ft)" error={errors.lotSqft?.message}><Input type="number" {...register('lotSqft')} /></Field>
            <Field label="Year built" error={errors.yearBuilt?.message}><Input type="number" {...register('yearBuilt')} aria-invalid={!!errors.yearBuilt} /></Field>
            <Field label="Garage spaces" error={errors.garage?.message}><Input type="number" {...register('garage')} /></Field>
            <Field label="HOA fees ($/mo)" hint="0 if none"><Input type="number" {...register('hoaFee')} /></Field>
            <Field label="Property tax ($/yr)"><Input type="number" {...register('propertyTax')} /></Field>
            <Field label="Available from" error={errors.availableFrom?.message}><Input type="date" {...register('availableFrom')} /></Field>
            {existing?.agentId || standing ? (
              <div className="lg:col-span-3"><p className="mb-1.5 text-[13px] font-semibold">Listing agent</p><p className="flex h-10 items-center rounded-xl surface-2 px-3.5 text-sm"><b className="mr-1">{users.find((u) => u.id === (existing?.agentId || standing))?.name}</b> assigned by the administrator</p></div>
            ) : (
              <Field label="Request an agent (optional)" hint="Only a request: the administrator decides who represents your property" className="lg:col-span-3"><Select {...register('preferredAgentId')}><option value="">No preference: administrator chooses</option>{agents.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.city}, {a.state}</option>)}</Select></Field>
            )}
          </div>
          <div className="border-t border-line p-5">
            <p className="mb-2 text-[13px] font-semibold">Amenities</p>
            <div className="flex flex-wrap gap-1.5">
              {AMENITIES.map((a) => { const on = amenities.includes(a); return <button key={a} type="button" aria-pressed={on} onClick={() => setAmenities(on ? amenities.filter((x) => x !== a) : [...amenities, a])} className={cn('rounded-full border px-3 py-1.5 text-xs font-semibold transition', on ? 'border-gold-400 bg-gold-400 text-navy-950' : 'border-line hover:border-gold-300')}>{a}</button> })}
            </div>
          </div>
        </Card>
        {lt === 'rent' && (
          <Card>
            <CardHeader title="Rental terms" description="Used on the listing page, in applications and to create the lease." />
            <div className={cn(sec, 'p-5')}>
              <Field label="Security deposit (USD)" error={errors.deposit?.message}><Input type="number" {...register('deposit')} aria-invalid={!!errors.deposit} /></Field>
              <Field label="Lease term (months)" error={errors.leaseMonths?.message}><Input type="number" {...register('leaseMonths')} aria-invalid={!!errors.leaseMonths} /></Field>
              <div className="flex flex-col justify-end gap-2 text-sm">
                {([['petsAllowed', 'Pets allowed'], ['furnished', 'Furnished'], ['utilitiesIncluded', 'Utilities included']] as const).map(([k, l]) => <label key={k} className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-[#b98c3c]" {...register(k)} /> {l}</label>)}
              </div>
            </div>
          </Card>
        )}
        {yearBuilt > 0 && yearBuilt < LEAD_PAINT_YEAR && (
          <Card className="border-amber-300">
            <CardHeader title="Lead-based paint disclosure (required)" description={`Built in ${yearBuilt}. Federal law (EPA/HUD) requires sellers and landlords of most homes built before 1978 to disclose known lead-based paint and hazards, and give buyers or tenants the EPA pamphlet, before a contract or lease is signed.`} />
            <div className="space-y-3 p-5">
              <label className="flex items-start gap-2 text-sm"><input type="radio" name="lp" className="mt-1 accent-[#b98c3c]" checked={leadPaint.status === 'none-known'} onChange={() => setLeadPaint({ ...leadPaint, status: 'none-known' })} /> <span>Seller has <b>no knowledge</b> of lead-based paint or hazards in the housing, and no reports or records.</span></label>
              <label className="flex items-start gap-2 text-sm"><input type="radio" name="lp" className="mt-1 accent-[#b98c3c]" checked={leadPaint.status === 'known'} onChange={() => setLeadPaint({ ...leadPaint, status: 'known' })} /> <span>Lead-based paint and/or hazards are <b>known</b> to be present (explain below and upload any reports under Documents).</span></label>
              <Field label={leadPaint.status === 'known' ? 'Describe what is known (required)' : 'Notes (optional)'}><Textarea value={leadPaint.notes} onChange={(e) => setLeadPaint({ ...leadPaint, notes: e.target.value })} placeholder="e.g. Painted window frames on 2nd floor tested positive in 2019; encapsulated." /></Field>
            </div>
          </Card>
        )}
        <Card>
          <CardHeader title="Media" description="Upload up to 8 photos (compressed locally). Drag to reorder; the first photo is the cover." />
          <div className="p-5">
            <Reorder.Group axis="x" values={images} onReorder={setImages} className="flex flex-wrap gap-3">
              {images.map((src, i) => (
                <Reorder.Item key={src.slice(-40) + i} value={src} className="group relative h-28 w-40 cursor-grab overflow-hidden rounded-xl active:cursor-grabbing">
                  <SmartImage src={src} alt={`Listing photo ${i + 1}`} className="h-full w-full" />
                  {i === 0 && <Badge tone="gold" className="absolute top-2 left-2">Cover</Badge>}
                  <button type="button" onClick={() => setImages(images.filter((_, j) => j !== i))} className="absolute top-2 right-2 grid size-7 place-items-center rounded-full bg-navy-950/70 text-white opacity-0 transition group-hover:opacity-100 focus:opacity-100" aria-label="Remove image"><X className="size-4" /></button>
                </Reorder.Item>
              ))}
              <label className="flex h-28 w-40 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-line text-xs font-semibold text-muted transition hover:border-gold-400">
                <ImagePlus className="mb-1 size-6 text-gold-500" /> {uploading ? 'Processing…' : 'Add photos'}
                <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { void onFiles(e.target.files); e.target.value = '' }} />
              </label>
            </Reorder.Group>
            {images.length === 0 && <p className="mt-2 text-xs text-muted">No photos uploaded; placeholder architectural photography will be used.</p>}
            <Field label="Video tour URL (optional)" error={errors.video?.message} className="mt-5 max-w-lg"><div className="relative"><Video className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" /><Input className="pl-9" placeholder="https://youtube.com/…" {...register('video')} /></div></Field>
            <p className="mt-3 text-xs text-muted">Ownership documents can be uploaded and SHA-256 fingerprinted under <Link to="/dashboard/documents" className="font-semibold underline">Documents</Link>.</p>
          </div>
        </Card>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {existing?.priceHistory && existing.priceHistory.length > 1 && <p className="mr-auto text-xs text-muted">Price history: {existing.priceHistory.map((h) => `$${h.price.toLocaleString('en-US')}`).join(' → ')}</p>}
          <Button type="button" variant="outline" onClick={() => nav(-1)}>Cancel</Button>
          {(!existing || existing.status === 'Draft' || existing.status === 'Rejected') && <Button type="submit" variant="outline" size="lg" onClick={() => setMode('draft')} loading={isSubmitting && mode === 'draft'}>{existing ? 'Save changes' : 'Save as draft'}</Button>}
          <Button type="submit" variant="gold" size="lg" onClick={() => setMode('submit')} loading={isSubmitting && mode === 'submit'}>
            {!existing ? (useStore.getState().config.requireListingApproval ? 'Submit for review' : 'Publish listing') : existing.status === 'Rejected' ? 'Save & resubmit' : existing.status === 'Draft' ? 'Save & submit' : 'Save changes'}
          </Button>
        </div>
      </form>
    </div>
  )
}

/* =================== INQUIRIES =================== */
export function Inquiries() {
  const { inquiries } = useScoped()
  const props = useStore((s) => s.properties)
  const reply = useStore((s) => s.replyInquiry)
  const [f, setF] = useState<'all' | 'open'>('all')
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const mine = inquiries.filter((i) => f === 'all' || !i.replied)
  return (
    <div>
      <PageHeader eyebrow="Messages" title="Property Inquiries" description="Questions from prospective buyers and tenants. Each inquiry also becomes a lead in your agent's CRM." actions={<Segmented value={f} onChange={setF} options={[{ value: 'all', label: 'All' }, { value: 'open', label: 'Needs reply' }]} />} />
      {mine.length === 0 ? <Card><EmptyState icon={MessageSquare} title="No inquiries" /></Card> : (
        <div className="space-y-3">
          {mine.map((i) => {
            const p = props.find((x) => x.id === i.propertyId)
            return (
              <Card key={i.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3"><Avatar name={i.fromName} size={40} /><div><p className="font-bold">{i.fromName}</p><p className="text-xs text-muted">{i.fromEmail}{i.fromPhone ? ` · ${i.fromPhone}` : ''} · {timeAgo(i.at)}</p></div></div>
                  <Badge tone={i.replied ? 'green' : 'amber'}>{i.replied ? `Replied${i.repliedBy ? ` by ${i.repliedBy}` : ''}` : 'Awaiting reply'}</Badge>
                </div>
                <p className="mt-3 text-sm">{i.message}</p>
                <p className="mt-2 text-xs text-muted">Re: <Link to={`/property/${i.propertyId}`} className="font-semibold underline">{p?.title}</Link></p>
                {!i.replied && (
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <Input value={drafts[i.id] ?? ''} onChange={(e) => setDrafts({ ...drafts, [i.id]: e.target.value })} placeholder={i.fromUserId ? 'Write a reply (sent to their EstateVerse inbox)…' : 'Guest inquiry: note your email reply…'} aria-label={`Reply to ${i.fromName}`} />
                    <div className="flex gap-2">
                      <a href={`mailto:${i.fromEmail}?subject=${encodeURIComponent('Re: ' + (p?.title ?? 'your inquiry'))}`}><Button size="sm" variant="outline" className="h-10"><Mail /> Email</Button></a>
                      <Button size="sm" className="h-10" onClick={() => { if (report(reply(i.id, drafts[i.id] ?? ''))) setDrafts({ ...drafts, [i.id]: '' }) }}><Reply /> Send reply</Button>
                    </div>
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}

/* =================== INTERESTED BUYERS =================== */
export function InterestedBuyers() {
  const user = useCurrentUser()!
  const props = useStore((s) => s.properties)
  const saved = useStore((s) => s.saved)
  const offers = useStore((s) => s.offers)
  const appts = useStore((s) => s.appointments)
  const inquiries = useStore((s) => s.inquiries)
  const users = useStore((s) => s.users)
  const mineIds = useMemo(() => new Set(props.filter((p) => p.sellerId === user.id).map((p) => p.id)), [props, user.id])
  const rows = useMemo(() => {
    const map = new Map<string, { buyerId: string; signals: string[]; props: Set<string>; score: number }>()
    const bump = (buyerId: string, propId: string, signal: string, pts: number) => {
      if (!mineIds.has(propId)) return
      const r = map.get(buyerId) ?? { buyerId, signals: [], props: new Set(), score: 0 }
      r.signals.push(signal); r.props.add(propId); r.score += pts
      map.set(buyerId, r)
    }
    Object.entries(saved).forEach(([uid, ids]) => ids.forEach((pid) => bump(uid, pid, 'Saved', 1)))
    appts.forEach((a) => bump(a.buyerId, a.propertyId, 'Viewing', 3))
    offers.forEach((o) => bump(o.buyerId, o.propertyId, 'Offer', 5))
    inquiries.forEach((i) => i.fromUserId && bump(i.fromUserId, i.propertyId, 'Inquiry', 2))
    return [...map.values()].sort((a, b) => b.score - a.score)
  }, [saved, appts, offers, inquiries, mineIds])
  return (
    <div>
      <PageHeader eyebrow="Demand" title="Interested Buyers" description="Buyers ranked by engagement with your listings: saves, inquiries, viewings and offers." />
      <Card>
        {rows.length === 0 ? <EmptyState icon={Users} title="No buyer activity yet" /> : (
          <Table>
            <thead><tr><Th>Buyer</Th><Th>Properties</Th><Th>Signals</Th><Th>Interest score</Th></tr></thead>
            <tbody>
              {rows.map((r) => {
                const b = users.find((u) => u.id === r.buyerId)
                // someone who only saved the home hasn't contacted you, so their identity stays private
                const known = r.signals.some((x) => x !== 'Saved')
                return (
                  <tr key={r.buyerId}>
                    <Td><div className="flex items-center gap-3"><Avatar name={known ? b?.name ?? '?' : '?'} size={34} /><div><p className="font-semibold">{known ? b?.name ?? 'Former user' : 'Anonymous buyer'}</p><p className="text-xs text-muted">{known ? b?.email : 'Saved your home; has not contacted you yet'}</p></div></div></Td>
                    <Td className="text-xs">{[...r.props].map((pid) => props.find((p) => p.id === pid)?.title).join(', ')}</Td>
                    <Td><div className="flex flex-wrap gap-1">{[...new Set(r.signals)].map((s) => <Badge key={s} tone={s === 'Offer' ? 'gold' : s === 'Viewing' ? 'violet' : 'neutral'}>{s} ×{r.signals.filter((x) => x === s).length}</Badge>)}</div></Td>
                    <Td><span className="font-display text-xl font-semibold">{r.score}</span></Td>
                  </tr>
                )
              })}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  )
}

export type { Property }
