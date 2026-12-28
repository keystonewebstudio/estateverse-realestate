import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { BookmarkPlus, LayoutGrid, List, Map as MapIcon, Search, SlidersHorizontal, X } from 'lucide-react'
import { useCurrentUser, usePublicProperties, useStore } from '@/store/useStore'
import { Dialog } from '@/components/ui/dialog'
import { report } from '@/lib/feedback'
import { PropertyCard, PropertyCardSkeleton } from './PropertyCard'
import { PropertyMap } from './LazyMap'
import { Button } from '@/components/ui/button'
import { Checkbox, Field, Input, Select } from '@/components/ui/form'
import { EmptyState, Segmented } from '@/components/ui/misc'
import { Sheet } from '@/components/ui/dialog'
import { AMENITIES, cn, US_STATES } from '@/lib/utils'
import type { Property } from '@/types'

interface Filters {
  q: string; listingType: '' | 'sale' | 'rent'; category: string; state: string; zip: string; min: string; max: string; beds: string; baths: string
  sqft: string; amenities: string[]; garage: boolean; yearMin: string; city: string
}
const EMPTY: Filters = { q: '', listingType: '', category: '', state: '', zip: '', min: '', max: '', beds: '', baths: '', sqft: '', amenities: [], garage: false, yearMin: '', city: '' }

const SORTS = {
  newest: { label: 'Newest', fn: (a: Property, b: Property) => b.createdAt.localeCompare(a.createdAt) },
  priceAsc: { label: 'Price: Low to High', fn: (a: Property, b: Property) => a.price - b.price },
  priceDesc: { label: 'Price: High to Low', fn: (a: Property, b: Property) => b.price - a.price },
  sqft: { label: 'Largest', fn: (a: Property, b: Property) => b.sqft - a.sqft },
  ppsf: { label: 'Best $ / sq ft', fn: (a: Property, b: Property) => a.price / a.sqft - b.price / b.sqft },
  popular: { label: 'Most viewed', fn: (a: Property, b: Property) => b.views - a.views },
}
type SortKey = keyof typeof SORTS

export function applyFilters(props: Property[], f: Filters) {
  const q = f.q.trim().toLowerCase()
  return props.filter((p) => {
    if (q && ![p.title, p.city, p.state, p.zip, p.address, US_STATES[p.state] ?? '', p.category].some((s) => s.toLowerCase().includes(q))) return false
    if (f.city && p.city !== f.city) return false
    if (f.listingType && p.listingType !== f.listingType) return false
    if (f.category && p.category !== f.category) return false
    if (f.state && p.state !== f.state) return false
    if (f.zip && !p.zip.startsWith(f.zip)) return false
    if (f.min && p.price < +f.min) return false
    if (f.max && p.price > +f.max) return false
    if (f.beds && p.beds < +f.beds) return false
    if (f.baths && p.baths < +f.baths) return false
    if (f.sqft && p.sqft < +f.sqft) return false
    if (f.garage && p.garage < 1) return false
    if (f.yearMin && p.yearBuilt < +f.yearMin) return false
    if (f.amenities.length && !f.amenities.every((a) => p.amenities.includes(a))) return false
    return true
  })
}

function FilterPanel({ f, set, states }: { f: Filters; set: (p: Partial<Filters>) => void; states: string[] }) {
  return (
    <div className="space-y-4">
      <Field label="Listing type">
        <Segmented value={f.listingType || 'all'} onChange={(v) => set({ listingType: v === 'all' ? '' : (v as 'sale' | 'rent') })} options={[{ value: 'all', label: 'All' }, { value: 'sale', label: 'Buy' }, { value: 'rent', label: 'Rent' }]} className="w-full [&>button]:flex-1" />
      </Field>
      <Field label="Property type">
        <Select value={f.category} onChange={(e) => set({ category: e.target.value })}>
          <option value="">Any type</option>
          {['House', 'Condo', 'Townhouse', 'Apartment', 'Villa', 'Loft'].map((t) => <option key={t}>{t}</option>)}
        </Select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="State">
          <Select value={f.state} onChange={(e) => set({ state: e.target.value })}>
            <option value="">All states</option>
            {states.map((s) => <option key={s} value={s}>{US_STATES[s]}</option>)}
          </Select>
        </Field>
        <Field label="ZIP code"><Input value={f.zip} onChange={(e) => set({ zip: e.target.value.replace(/\D/g, '').slice(0, 5) })} placeholder="e.g. 33137" inputMode="numeric" /></Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Min price ($)"><Input type="number" value={f.min} onChange={(e) => set({ min: e.target.value })} placeholder="No min" /></Field>
        <Field label="Max price ($)"><Input type="number" value={f.max} onChange={(e) => set({ max: e.target.value })} placeholder="No max" /></Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Bedrooms">
          <Select value={f.beds} onChange={(e) => set({ beds: e.target.value })}><option value="">Any</option>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}+</option>)}</Select>
        </Field>
        <Field label="Bathrooms">
          <Select value={f.baths} onChange={(e) => set({ baths: e.target.value })}><option value="">Any</option>{[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}+</option>)}</Select>
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Min sq ft">
          <Select value={f.sqft} onChange={(e) => set({ sqft: e.target.value })}><option value="">Any</option>{[750, 1000, 1500, 2000, 3000, 4000].map((n) => <option key={n} value={n}>{n.toLocaleString('en-US')}+</option>)}</Select>
        </Field>
        <Field label="Built after">
          <Select value={f.yearMin} onChange={(e) => set({ yearMin: e.target.value })}><option value="">Any year</option>{[1900, 1950, 1990, 2000, 2010, 2015, 2020].map((n) => <option key={n} value={n}>{n}</option>)}</Select>
        </Field>
      </div>
      <Checkbox id="garage" label="Has garage" checked={f.garage} onChange={(v) => set({ garage: v })} />
      <div>
        <p className="mb-2 text-[13px] font-semibold">Amenities</p>
        <div className="flex flex-wrap gap-1.5">
          {AMENITIES.slice(0, 16).map((a) => {
            const on = f.amenities.includes(a)
            return (
              <button key={a} type="button" aria-pressed={on} onClick={() => set({ amenities: on ? f.amenities.filter((x) => x !== a) : [...f.amenities, a] })}
                className={cn('rounded-full border px-2.5 py-1 text-xs font-semibold transition', on ? 'border-gold-400 bg-gold-400 text-navy-950' : 'border-line hover:border-gold-300')}>
                {a}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export function Marketplace({ fixedType, title, compact }: { fixedType?: 'sale' | 'rent'; title?: string; compact?: boolean }) {
  const all = usePublicProperties()
  const [params, setParams] = useSearchParams()
  const [f, setF] = useState<Filters>(() => ({
    ...EMPTY,
    q: params.get('q') ?? '', category: params.get('type') ?? params.get('category') ?? '', max: params.get('max') ?? '', min: params.get('min') ?? '', city: params.get('city') ?? '',
    state: params.get('state') ?? '', beds: params.get('beds') ?? '', baths: params.get('baths') ?? '', sqft: params.get('sqft') ?? '', zip: params.get('zip') ?? '', yearMin: params.get('yearMin') ?? '', garage: params.get('garage') === '1', amenities: params.get('amenities') ? params.get('amenities')!.split('|') : [],
    listingType: fixedType ?? ((params.get('listingType') as Filters['listingType']) || ''),
  }))
  const user = useCurrentUser()
  const saveSearch = useStore((s) => s.saveSearch)
  const addHistory = useStore((s) => s.addSearchHistory)
  const [saveOpen, setSaveOpen] = useState(false)
  const [searchName, setSearchName] = useState('')
  /** Filter values in the same key format used by saved-search alerts. */
  const searchParams = () => ({ q: f.q, city: f.city, listingType: f.listingType, category: f.category, state: f.state, min: f.min, max: f.max, beds: f.beds, baths: f.baths, sqft: f.sqft, zip: f.zip, yearMin: f.yearMin, garage: f.garage ? '1' : '', amenities: f.amenities.join('|') })
  const [sort, setSort] = useState<SortKey>('newest')
  const [view, setView] = useState<'grid' | 'list' | 'map'>('grid')
  const [limit, setLimit] = useState(9)
  const [loading, setLoading] = useState(true)
  const [showSug, setShowSug] = useState(false)
  const [mobileFilters, setMobileFilters] = useState(false)

  useEffect(() => { const t = setTimeout(() => setLoading(false), 450); return () => clearTimeout(t) }, [])
  useEffect(() => { setF((x) => ({ ...x, listingType: fixedType ?? x.listingType })) }, [fixedType])
  useEffect(() => { setLimit(9) }, [f, sort])

  const set = (p: Partial<Filters>) => setF((x) => ({ ...x, ...p }))
  const states = useMemo(() => [...new Set(all.map((p) => p.state))].sort(), [all])
  const results = useMemo(() => applyFilters(all, f).sort(SORTS[sort].fn), [all, f, sort])
  // record search history (debounced) for signed-in users
  useEffect(() => {
    if (!f.q.trim() || f.q.trim().length < 2) return
    const t = setTimeout(() => addHistory(f.q, 'marketplace', results.length), 1200)
    return () => clearTimeout(t)
  }, [f.q, results.length, addHistory])

  const suggestions = useMemo(() => {
    const q = f.q.trim().toLowerCase()
    if (q.length < 1) return []
    const pool = new Set<string>()
    all.forEach((p) => {
      ;[`${p.city}, ${p.state}`, p.zip, p.title].forEach((s) => s.toLowerCase().includes(q) && pool.add(s))
    })
    return [...pool].slice(0, 6)
  }, [all, f.q])

  const chips: { k: string; label: string; clear: () => void }[] = []
  if (f.q) chips.push({ k: 'q', label: `"${f.q}"`, clear: () => set({ q: '' }) })
  if (f.city) chips.push({ k: 'city', label: f.city, clear: () => { set({ city: '' }); params.delete('city'); setParams(params) } })
  if (f.listingType && !fixedType) chips.push({ k: 'lt', label: f.listingType === 'rent' ? 'For rent' : 'For sale', clear: () => set({ listingType: '' }) })
  if (f.category) chips.push({ k: 'cat', label: f.category, clear: () => set({ category: '' }) })
  if (f.state) chips.push({ k: 'st', label: US_STATES[f.state], clear: () => set({ state: '' }) })
  if (f.zip) chips.push({ k: 'zip', label: `ZIP ${f.zip}`, clear: () => set({ zip: '' }) })
  if (f.min) chips.push({ k: 'min', label: `Min $${(+f.min).toLocaleString('en-US')}`, clear: () => set({ min: '' }) })
  if (f.max) chips.push({ k: 'max', label: `Max $${(+f.max).toLocaleString('en-US')}`, clear: () => set({ max: '' }) })
  if (f.beds) chips.push({ k: 'beds', label: `${f.beds}+ beds`, clear: () => set({ beds: '' }) })
  if (f.baths) chips.push({ k: 'baths', label: `${f.baths}+ baths`, clear: () => set({ baths: '' }) })
  if (f.sqft) chips.push({ k: 'sqft', label: `${(+f.sqft).toLocaleString('en-US')}+ sq ft`, clear: () => set({ sqft: '' }) })
  if (f.yearMin) chips.push({ k: 'yr', label: `Built ${f.yearMin}+`, clear: () => set({ yearMin: '' }) })
  if (f.garage) chips.push({ k: 'g', label: 'Garage', clear: () => set({ garage: false }) })
  f.amenities.forEach((a) => chips.push({ k: a, label: a, clear: () => set({ amenities: f.amenities.filter((x) => x !== a) }) }))
  const clearAll = () => { setF({ ...EMPTY, listingType: fixedType ?? '' }); setParams({}) }

  return (
    <div className={cn(!compact && 'mx-auto max-w-7xl px-5 py-10 lg:px-8')}>
      {title && (
        <div className="mb-8">
          <p className="eyebrow mb-2">{fixedType === 'rent' ? 'Rentals' : fixedType === 'sale' ? 'Homes for sale' : 'Marketplace'}</p>
          <h1 className="text-4xl font-semibold sm:text-5xl">{title}</h1>
        </div>
      )}

      <div className="relative mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
          <Input value={f.q} onChange={(e) => { set({ q: e.target.value }); setShowSug(true) }} onFocus={() => setShowSug(true)} onBlur={() => setTimeout(() => setShowSug(false), 150)} placeholder="Search by city, state, ZIP, address or title" className="h-12 pl-10" aria-label="Search properties" aria-autocomplete="list" />
          <AnimatePresence>
            {showSug && suggestions.length > 0 && (
              <motion.ul initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute top-full right-0 left-0 z-20 mt-1 overflow-hidden rounded-xl border border-line surface shadow-[var(--shadow-lift)]" role="listbox">
                {suggestions.map((s) => (
                  <li key={s}><button className="w-full px-4 py-2.5 text-left text-sm hover:bg-[var(--surface-2)]" onMouseDown={() => { set({ q: s.includes(',') ? s.split(',')[0] : s }); setShowSug(false) }}>{s}</button></li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="h-12 lg:hidden" onClick={() => setMobileFilters(true)}><SlidersHorizontal /> Filters {chips.length > 0 && `(${chips.length})`}</Button>
          <Select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="h-12 w-auto min-w-44" aria-label="Sort by">
            {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </Select>
          <Segmented value={view} onChange={setView} className="hidden h-12 items-center sm:inline-flex" options={[{ value: 'grid', label: <LayoutGrid className="size-4" aria-label="Grid view" /> }, { value: 'list', label: <List className="size-4" aria-label="List view" /> }, { value: 'map', label: <MapIcon className="size-4" aria-label="Map view" /> }]} />
        </div>
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <p className="mr-2 text-sm"><b>{results.length}</b> <span className="text-muted">{results.length === 1 ? 'property' : 'properties'} found</span></p>
        {chips.map((c) => (
          <motion.button layout key={c.k} onClick={c.clear} className="flex items-center gap-1 rounded-full bg-navy-900 px-3 py-1 text-xs font-semibold text-white dark:bg-white/10" aria-label={`Remove filter ${c.label}`}>
            {c.label} <X className="size-3" />
          </motion.button>
        ))}
        {chips.length > 0 && <button onClick={clearAll} className="text-xs font-bold text-gold-600 hover:underline dark:text-gold-300">Clear all filters</button>}
        {chips.length > 0 && user?.role === 'buyer' && <Button size="sm" variant="outline" onClick={() => { setSearchName(chips.map((c) => c.label).slice(0, 3).join(', ')); setSaveOpen(true) }}><BookmarkPlus /> Save search</Button>}
        <Segmented value={view} onChange={setView} className="ml-auto sm:hidden" options={[{ value: 'grid', label: <LayoutGrid className="size-4" /> }, { value: 'list', label: <List className="size-4" /> }, { value: 'map', label: <MapIcon className="size-4" /> }]} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <aside className="card sticky top-24 hidden h-fit max-h-[calc(100vh-7rem)] overflow-y-auto p-5 scrollbar-thin lg:block">
          <div className="mb-4 flex items-center justify-between"><p className="font-bold">Filters</p><button onClick={clearAll} className="text-xs font-bold text-gold-600 dark:text-gold-300">Reset</button></div>
          <FilterPanel f={f} set={set} states={states} />
        </aside>
        <Dialog open={saveOpen} onOpenChange={setSaveOpen} title="Save this search" description="You'll get a notification when a newly approved listing matches these filters."
          footer={<><Button variant="outline" onClick={() => setSaveOpen(false)}>Cancel</Button><Button onClick={() => { if (report(saveSearch(searchName, searchParams()))) setSaveOpen(false) }}>Save search</Button></>}>
          <Field label="Name"><Input value={searchName} onChange={(e) => setSearchName(e.target.value)} /></Field>
          <p className="mt-3 text-xs text-muted">Filters: {chips.map((c) => c.label).join(' · ')}</p>
        </Dialog>
        <Sheet open={mobileFilters} onOpenChange={setMobileFilters} title="Filters">
          <div className="p-5"><FilterPanel f={f} set={set} states={states} /><Button className="mt-6 w-full" onClick={() => setMobileFilters(false)}>Show {results.length} results</Button></div>
        </Sheet>

        <div className="min-w-0">
          {loading ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <PropertyCardSkeleton key={i} />)}</div>
          ) : results.length === 0 ? (
            <div className="card"><EmptyState title="No properties match these filters" description="Try widening your price range, removing amenities, or searching a different city." action={<Button onClick={clearAll}>Clear filters</Button>} /></div>
          ) : view === 'map' ? (
            <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
              <PropertyMap properties={results} height={640} />
              <div className="max-h-[640px] space-y-3 overflow-y-auto pr-1 scrollbar-thin">
                {results.map((p, i) => <PropertyCard key={p.id} property={p} index={i} />)}
              </div>
            </div>
          ) : (
            <>
              <div className={cn('grid gap-5', view === 'grid' ? 'sm:grid-cols-2 xl:grid-cols-3' : 'grid-cols-1')}>
                {results.slice(0, limit).map((p, i) => <PropertyCard key={p.id} property={p} layout={view} index={i % 9} />)}
              </div>
              {limit < results.length && (
                <div className="mt-8 text-center">
                  <Button variant="outline" size="lg" onClick={() => setLimit((l) => l + 9)}>Load more ({results.length - limit} remaining)</Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
