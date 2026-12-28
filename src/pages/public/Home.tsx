import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowRight, Bot, Building, Building2, Calculator, CalendarCheck2, Castle, Fingerprint, Home as HomeIcon, KeyRound, LineChart, MapPin, ScanEye, Search, ShieldCheck,
  Sparkles, Star, Store, Warehouse, Users, Workflow,
} from 'lucide-react'
import { toast } from 'sonner'
import { usePublicProperties, useStore } from '@/store/useStore'
import { PropertyCard } from '@/components/property/PropertyCard'
import { SmartImage } from '@/components/ui/SmartImage'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/form'
import { Avatar, Badge, Segmented } from '@/components/ui/misc'
import { CITY_IMAGES, HERO_IMAGE } from '@/data/images'
import { cn } from '@/lib/utils'
import { isWorkingAgent } from '@/lib/permissions'

const fadeUp = { initial: { opacity: 0, y: 24 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-60px' }, transition: { duration: 0.6, ease: [0.2, 0.8, 0.2, 1] as const } }

function SectionHead({ eyebrow, title, sub, action }: { eyebrow: string; title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <motion.div {...fadeUp} className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
      <div className="max-w-2xl">
        <p className="eyebrow mb-3">{eyebrow}</p>
        <h2 className="text-3xl leading-[1.1] font-semibold sm:text-[42px]">{title}</h2>
        {sub && <p className="mt-3 text-[15px] text-muted">{sub}</p>}
      </div>
      {action}
    </motion.div>
  )
}

function HeroSearch() {
  const nav = useNavigate()
  const [mode, setMode] = useState<'buy' | 'rent' | 'sell'>('buy')
  const [q, setQ] = useState('')
  const [type, setType] = useState('')
  const [max, setMax] = useState('')
  const go = (e: React.FormEvent) => {
    e.preventDefault()
    if (mode === 'sell') return nav('/sell')
    const p = new URLSearchParams()
    if (q) p.set('q', q)
    if (type) p.set('type', type)
    if (max) p.set('max', max)
    nav(`/${mode}?${p.toString()}`)
  }
  return (
    <div className="w-full max-w-4xl rounded-[22px] border border-white/15 bg-white/10 p-2 shadow-2xl backdrop-blur-xl">
      <div className="flex items-center justify-between px-2 pt-1 pb-2">
        <div className="inline-flex rounded-xl bg-navy-950/40 p-1">
          {(['buy', 'rent', 'sell'] as const).map((m) => (
            <button key={m} onClick={() => setMode(m)} className={cn('relative rounded-lg px-4 py-1.5 text-sm font-bold capitalize transition', mode === m ? 'text-navy-950' : 'text-white/80 hover:text-white')}>
              {mode === m && <motion.span layoutId="hero-mode" className="absolute inset-0 rounded-lg bg-gold-400" />}
              <span className="relative">{m}</span>
            </button>
          ))}
        </div>
        <Link to="/ai-assistant" className="hidden items-center gap-1.5 text-xs font-bold text-gold-200 hover:text-white sm:flex"><Sparkles className="size-3.5" /> Try AI natural-language search</Link>
      </div>
      <form onSubmit={go} className="grid gap-2 rounded-2xl bg-white p-2 sm:grid-cols-[1.6fr_1fr_1fr_auto] dark:bg-navy-900">
        <label className="flex items-center gap-2 rounded-xl px-3">
          <MapPin className="size-4 shrink-0 text-gold-500" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={mode === 'sell' ? 'Your property address' : 'City, neighborhood or ZIP code'} className="h-12 border-0 px-0 focus:ring-0" aria-label="Location" />
        </label>
        <Select value={type} onChange={(e) => setType(e.target.value)} className="h-12 border-0 surface-2" aria-label="Property type" disabled={mode === 'sell'}>
          <option value="">Any type</option>
          {['House', 'Condo', 'Townhouse', 'Apartment', 'Villa', 'Loft'].map((t) => <option key={t}>{t}</option>)}
        </Select>
        <Select value={max} onChange={(e) => setMax(e.target.value)} className="h-12 border-0 surface-2" aria-label="Max price" disabled={mode === 'sell'}>
          <option value="">Max price</option>
          {(mode === 'rent' ? [2500, 3500, 5000, 7500] : [500000, 750000, 1000000, 2000000, 5000000]).map((v) => <option key={v} value={v}>${v.toLocaleString('en-US')}{mode === 'rent' ? '/mo' : ''}</option>)}
        </Select>
        <Button type="submit" variant="gold" size="lg" className="h-12 px-7"><Search /> {mode === 'sell' ? 'Get started' : 'Search'}</Button>
      </form>
    </div>
  )
}

export default function Home() {
  const props = usePublicProperties()
  const users = useStore((s) => s.users)
  const reduce = useReducedMotion()
  const [tab, setTab] = useState<'sale' | 'rent'>('sale')
  const featured = useMemo(() => props.filter((p) => p.listingType === tab).sort((a, b) => Number(!!b.featured) - Number(!!a.featured) || b.views - a.views).slice(0, 6), [props, tab])
  const allAgents = users.filter(isWorkingAgent)
  const agents = allAgents.slice(0, 4)
  const liveCount = props.filter((p) => p.status === 'Active').length
  const closedDeals = useStore((s) => s.deals.filter((d) => d.status === 'Closed').length)
  const cityCounts = useMemo(() => props.reduce<Record<string, number>>((a, p) => ((a[p.city] = (a[p.city] ?? 0) + 1), a), {}), [props])
  const catCounts = useMemo(() => props.reduce<Record<string, number>>((a, p) => ((a[p.category] = (a[p.category] ?? 0) + 1), a), {}), [props])
  const cities = ['New York', 'Miami', 'Los Angeles', 'San Francisco', 'Chicago', 'Austin', 'Seattle', 'Boston']

  return (
    <>
      {/* HERO */}
      <section className="relative flex min-h-[100svh] items-center overflow-hidden bg-navy-950">
        <motion.div className="absolute inset-0" initial={{ scale: reduce ? 1 : 1.08 }} animate={{ scale: 1 }} transition={{ duration: 2.2, ease: 'easeOut' }}>
          <SmartImage src={HERO_IMAGE} alt="Modern luxury residence at dusk" className="h-full w-full" eager />
        </motion.div>
        <div className="absolute inset-0 bg-gradient-to-r from-navy-950/90 via-navy-950/60 to-navy-950/20" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-navy-950/80 to-transparent" />
        <div className="relative mx-auto w-full max-w-7xl px-5 pt-32 pb-20 lg:px-8">
          <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="eyebrow mb-5 flex items-center gap-2 text-gold-300">
            <span className="h-px w-10 bg-gold-400" /> AI-powered brokerage · United States
          </motion.p>
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.8 }} className="max-w-3xl text-[44px] leading-[1.02] font-medium text-white sm:text-6xl lg:text-[76px]">
            Find the home that <em className="font-normal text-gold-300">fits your life</em>, not just your search.
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }} className="mt-6 max-w-xl text-[16px] leading-relaxed text-white/75 sm:text-lg">
            EstateVerse pairs licensed American agents with eight specialised AI agents, so search, valuation, viewings, offers and document verification all happen in one place.
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }} className="mt-10">
            <HeroSearch />
          </motion.div>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }} className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-3 text-sm text-white/70">
            {[[String(liveCount), 'homes on the market'], [String(allAgents.length), 'verified agents'], ['8', 'AI agents'], ['SHA-256', 'document integrity']].map(([v, l]) => (
              <span key={l}><b className="font-display text-xl font-semibold text-white">{v}</b> <span className="ml-1">{l}</span></span>
            ))}
          </motion.div>
        </div>
      </section>

      {/* FEATURED */}
      <section className="mx-auto max-w-7xl px-5 pt-24 lg:px-8">
        <SectionHead
          eyebrow="Featured listings"
          title="Exceptional homes across America"
          sub="Hand-picked residences from our network of agents, from Biscayne Bay to Pacific Heights."
          action={<div className="flex items-center gap-3"><Segmented value={tab} onChange={setTab} options={[{ value: 'sale', label: 'For Sale' }, { value: 'rent', label: 'For Rent' }]} /><Link to={tab === 'sale' ? '/buy' : '/rent'} className={buttonVariants({ variant: 'outline' })}>View all <ArrowRight /></Link></div>}
        />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((p, i) => <PropertyCard key={p.id} property={p} index={i} />)}
          {featured.length === 0 && (
            <div className="card col-span-full p-10 text-center">
              <p className="font-display text-2xl">No {tab === 'sale' ? 'homes for sale' : 'rentals'} listed yet</p>
              <p className="mx-auto mt-2 max-w-lg text-sm text-muted">Listings appear here once a seller lists a home with a verified agent and the administrator approves it.</p>
              <div className="mt-5 flex justify-center gap-2"><Link to="/register?role=seller" className={buttonVariants({ variant: 'gold' })}>List a property</Link><Link to="/register?role=agent" className={buttonVariants({ variant: 'outline' })}>Join as an agent</Link></div>
            </div>
          )}
        </div>
      </section>

      {/* LOCATIONS */}
      <section className="mx-auto max-w-7xl px-5 pt-28 lg:px-8">
        <SectionHead eyebrow="Popular locations" title="Explore top US markets" sub="Browse listings in the country's most in-demand metros." />
        <div className="grid auto-rows-[200px] grid-cols-2 gap-4 lg:grid-cols-4">
          {cities.map((c, i) => (
            <motion.div key={c} {...fadeUp} transition={{ ...fadeUp.transition, delay: i * 0.05 }} className={cn(i === 0 && 'row-span-2', i === 5 && 'lg:col-span-2')}>
              <Link to={`/properties?city=${encodeURIComponent(c)}`} className="group relative block h-full overflow-hidden rounded-2xl">
                <SmartImage src={CITY_IMAGES[c]} alt={`${c} skyline`} className="h-full w-full transition duration-700 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-navy-950/85 via-navy-950/10 to-transparent" />
                <div className="absolute bottom-4 left-4 text-white">
                  <p className="font-display text-2xl font-semibold">{c}</p>
                  <p className="text-sm text-white/75">{cityCounts[c] ?? 0} properties</p>
                </div>
                <span className="absolute top-4 right-4 grid size-9 place-items-center rounded-full bg-white/15 text-white opacity-0 backdrop-blur transition group-hover:opacity-100"><ArrowRight className="size-4" /></span>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* CATEGORIES */}
      <section className="mx-auto max-w-7xl px-5 pt-28 lg:px-8">
        <SectionHead eyebrow="Property categories" title="Every way to live" />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
          {[
            ['House', HomeIcon], ['Condo', Building2], ['Townhouse', Store], ['Apartment', Building], ['Villa', Castle], ['Loft', Warehouse],
          ].map(([name, Icon], i) => {
            const I = Icon as typeof HomeIcon
            return (
              <motion.div key={name as string} {...fadeUp} transition={{ ...fadeUp.transition, delay: i * 0.05 }}>
                <Link to={`/properties?type=${name}`} className="card group flex flex-col items-center gap-3 p-6 text-center transition hover:-translate-y-1 hover:border-gold-300">
                  <span className="grid size-14 place-items-center rounded-2xl bg-gold-50 text-gold-600 transition group-hover:bg-gold-400 group-hover:text-navy-950 dark:bg-gold-500/10 dark:text-gold-300"><I className="size-6" /></span>
                  <span className="font-bold">{name as string}s</span>
                  <span className="text-xs text-muted">{catCounts[name as string] ?? 0} listings</span>
                </Link>
              </motion.div>
            )
          })}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="mt-28 bg-navy-950 py-24 text-white">
        <div className="mx-auto max-w-7xl px-5 lg:px-8">
          <motion.div {...fadeUp} className="mb-14 max-w-2xl">
            <p className="eyebrow mb-3 text-gold-300">How EstateVerse works</p>
            <h2 className="text-3xl leading-tight font-semibold sm:text-[42px]">From first search to closing day, without the chaos</h2>
          </motion.div>
          <div className="grid gap-px overflow-hidden rounded-2xl bg-white/10 md:grid-cols-4">
            {[
              [Search, 'Discover', 'Describe what you want in plain English. Our search agent turns it into precise filters.'],
              [CalendarCheck2, 'Tour', 'Book viewings against real agent availability. No double-bookings, instant confirmations.'],
              [LineChart, 'Negotiate', 'Submit offers, receive counter-offers and track every step of the negotiation history.'],
              [Fingerprint, 'Verify & close', 'Register documents with SHA-256 fingerprints and confirm they haven\'t been altered.'],
            ].map(([Icon, t, d], i) => {
              const I = Icon as typeof Search
              return (
                <motion.div key={t as string} {...fadeUp} transition={{ ...fadeUp.transition, delay: i * 0.08 }} className="bg-navy-950 p-8">
                  <span className="font-display text-5xl text-white/15">0{i + 1}</span>
                  <I className="mt-6 size-7 text-gold-400" />
                  <h3 className="mt-4 text-xl font-semibold">{t as string}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/60">{d as string}</p>
                </motion.div>
              )
            })}
          </div>
        </div>
      </section>

      {/* AI FEATURES */}
      <section className="mx-auto max-w-7xl px-5 pt-28 lg:px-8">
        <SectionHead eyebrow="AI-powered real estate" title="Eight specialised agents, working for you" sub="Every AI capability in this demonstration runs locally in your browser with transparent, deterministic logic, clearly labelled as a simulation." action={<Link to="/register" className={buttonVariants({ variant: 'default' })}>Explore the platform <ArrowRight /></Link>} />
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {[
            [Sparkles, 'Property Search Agent', 'Natural-language queries become structured filters with match scores.'],
            [Users, 'Lead Qualification Agent', 'Scores leads on budget, timeline, pre-approval and engagement.'],
            [Calculator, 'Property Valuation Agent', 'Illustrative estimates with a transparent factor breakdown.'],
            [CalendarCheck2, 'Appointment Agent', 'Checks agent availability and books, moves or cancels viewings.'],
            [Workflow, 'Follow-Up Agent', 'Drafts personalised follow-ups and schedules reminders.'],
            [ShieldCheck, 'Document Agent', 'Extracts key fields, summarises and flags missing information.'],
            [Star, 'Recommendation Agent', 'Ranks homes against your preferences and saved properties.'],
            [Bot, 'Broker Agent', 'Analyses the CRM pipeline and suggests next-best actions.'],
          ].map(([Icon, t, d], i) => {
            const I = Icon as typeof Search
            return (
              <motion.div key={t as string} {...fadeUp} transition={{ ...fadeUp.transition, delay: (i % 4) * 0.06 }} className="card group p-6 transition hover:-translate-y-1 hover:shadow-[var(--shadow-lift)]">
                <span className="grid size-11 place-items-center rounded-xl bg-navy-900 text-gold-300 dark:bg-white/5"><I className="size-5" /></span>
                <h3 className="mt-5 font-sans text-[15px] font-bold tracking-normal">{t as string}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{d as string}</p>
              </motion.div>
            )
          })}
        </div>
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <Link to="/ai-assistant" className="card group flex items-center gap-5 p-6 transition hover:border-gold-300">
            <span className="grid size-14 place-items-center rounded-2xl bg-teal-600 text-white"><Bot className="size-6" /></span>
            <div className="flex-1"><p className="font-bold">Ask the EstateVerse Assistant</p><p className="text-sm text-muted">Search, compare and learn the US buying process in a conversation.</p></div>
            <ArrowRight className="size-5 text-muted transition group-hover:translate-x-1" />
          </Link>
          <Link to="/login" className="card group flex items-center gap-5 p-6 transition hover:border-gold-300">
            <span className="grid size-14 place-items-center rounded-2xl bg-gold-400 text-navy-950"><ScanEye className="size-6" /></span>
            <div className="flex-1"><p className="font-bold">Image analysis & document verification</p><p className="text-sm text-muted">Pixel-level photo quality checks and real SHA-256 hashing.</p></div>
            <ArrowRight className="size-5 text-muted transition group-hover:translate-x-1" />
          </Link>
        </div>
      </section>

      {/* AGENTS */}
      {agents.length > 0 && (<section className="mx-auto max-w-7xl px-5 pt-28 lg:px-8">
        <SectionHead eyebrow="Featured agents" title="Local expertise, nationwide" action={<Link to="/agents" className={buttonVariants({ variant: 'outline' })}>All agents <ArrowRight /></Link>} />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {agents.map((a, i) => (
            <motion.div key={a.id} {...fadeUp} transition={{ ...fadeUp.transition, delay: i * 0.06 }}>
              <Link to={`/agents/${a.id}`} className="card group block p-6 text-center transition hover:-translate-y-1 hover:shadow-[var(--shadow-lift)]">
                <Avatar name={a.name} size={80} className="mx-auto ring-4 ring-gold-100 dark:ring-gold-500/20" />
                <p className="mt-4 font-bold">{a.name}</p>
                <p className="text-xs text-muted">{a.title}</p>
                <p className="mt-1 flex items-center justify-center gap-1 text-xs text-muted"><MapPin className="size-3" />{a.city}, {a.state}</p>
                <div className="mt-4 flex justify-center gap-4 border-t border-line pt-4 text-sm">
                  <span className="flex items-center gap-1 font-bold"><Star className="size-4 fill-gold-400 text-gold-400" />{a.licenseState ?? a.state} license</span>
                  <span className="text-muted"><b className="text-fg">{a.dealsClosed ?? 0}</b> deals</span>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>)}

      {/* WHY + STATS */}
      <section className="mx-auto mt-28 max-w-7xl px-5 lg:px-8">
        <div className="grid gap-10 overflow-hidden rounded-[28px] bg-gold-50 p-8 sm:p-12 lg:grid-cols-2 dark:bg-navy-900">
          <motion.div {...fadeUp}>
            <p className="eyebrow mb-3">Why choose EstateVerse</p>
            <h2 className="text-3xl leading-tight font-semibold sm:text-4xl">A brokerage built around transparency</h2>
            <ul className="mt-8 space-y-5">
              {[
                ['Honest AI', 'Every simulated model is labelled. You always know what is real computation and what is a demonstration.'],
                ['Verified documents', 'SHA-256 fingerprints let anyone confirm a contract hasn\'t changed since it was registered.'],
                ['One workspace', 'Buyers, sellers, agents and admins share consistent data, from listing to closing.'],
              ].map(([t, d]) => (
                <li key={t} className="flex gap-4">
                  <span className="mt-1 grid size-6 shrink-0 place-items-center rounded-full bg-navy-900 text-[11px] font-bold text-gold-300">✓</span>
                  <div><p className="font-bold">{t}</p><p className="text-sm text-muted">{d}</p></div>
                </li>
              ))}
            </ul>
          </motion.div>
          <div className="grid grid-cols-2 gap-4">
            {[[String(liveCount), 'Homes on the market'], [String(allAgents.length), 'Verified agents'], [String(closedDeals), 'Deals closed'], [String(Object.keys(cityCounts).length), 'US cities covered']].map(([v, l], i) => (
              <motion.div key={l} {...fadeUp} transition={{ ...fadeUp.transition, delay: i * 0.07 }} className="card flex flex-col justify-end p-6">
                <p className="font-display text-4xl font-semibold text-navy-900 dark:text-gold-300">{v}</p>
                <p className="mt-1 text-sm text-muted">{l}</p>
              </motion.div>
            ))}
            <p className="col-span-2 text-[11px] text-muted">Live figures from the platform.</p>
          </div>
        </div>
      </section>

      {/* WHO DOES WHAT */}
      <section className="mx-auto max-w-7xl px-5 pt-28 lg:px-8">
        <SectionHead eyebrow="How a US transaction runs here" title="Four roles, one connected workflow" sub="Each step happens in the same order as a real American brokerage transaction." />
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {[
            ['1', 'Administrator', 'Verifies agent licenses, approves listings and documents, monitors the platform.'],
            ['2', 'Agent / Broker', 'Licensed professional: lists homes for sellers, signs buyer agreements, runs viewings, offers and closings.'],
            ['3', 'Seller / Landlord', 'Lists a home with an agent (with required disclosures), reviews offers and counters, leases rentals.'],
            ['4', 'Buyer / Tenant', 'Searches, signs a buyer agreement, tours, makes an offer with terms, then closes or applies to rent.'],
          ].map(([n, t, d], i) => (
            <motion.div key={t} {...fadeUp} transition={{ ...fadeUp.transition, delay: i * 0.08 }} className="card p-7">
              <span className="font-display text-4xl text-gold-400">{n}</span>
              <p className="mt-3 font-bold">{t}</p>
              <p className="mt-1 text-sm text-muted">{d}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* CTA / NEWSLETTER */}
      <section className="mx-auto max-w-7xl px-5 pt-28 lg:px-8">
        <motion.div {...fadeUp} className="relative overflow-hidden rounded-[28px] bg-navy-900 px-8 py-14 text-white sm:px-14">
          <div className="absolute -top-20 -right-20 size-80 rounded-full border border-gold-400/20" />
          <div className="absolute -top-8 -right-8 size-56 rounded-full border border-gold-400/20" />
          <div className="relative grid items-center gap-8 lg:grid-cols-2">
            <div>
              <Badge tone="gold" className="mb-4">Weekly market brief</Badge>
              <h2 className="text-3xl font-semibold sm:text-4xl">Get new listings and market insights first.</h2>
              <p className="mt-3 text-white/65">Curated listings, mortgage-rate context and neighborhood trends, every Thursday.</p>
            </div>
            <NewsletterForm />
          </div>
        </motion.div>
      </section>
    </>
  )
}

function NewsletterForm() {
  const [email, setEmail] = useState('')
  const [city, setCity] = useState('Any')
  const [done, setDone] = useState(false)
  if (done) return <div className="rounded-2xl bg-white/10 p-6"><p className="font-bold">You're subscribed (demo).</p><p className="text-sm text-white/70">Preferences saved: {city} market. No real emails are sent.</p><Button variant="glass" size="sm" className="mt-3" onClick={() => setDone(false)}>Change preferences</Button></div>
  return (
    <form
      className="flex flex-col gap-2 sm:flex-row"
      onSubmit={(e) => {
        e.preventDefault()
        if (!/^\S+@\S+\.\S+$/.test(email)) return toast.error('Please enter a valid email address.')
        setDone(true)
        toast.success('Subscribed to the EstateVerse brief (demo)')
      }}
    >
      <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" className="h-12 flex-1 border-white/15 bg-white/10 text-white placeholder:text-white/50" aria-label="Email" />
      <Select value={city} onChange={(e) => setCity(e.target.value)} className="h-12 border-white/15 bg-white/10 text-white sm:w-40" aria-label="Preferred market">
        {['Any', 'New York', 'Miami', 'Los Angeles', 'Austin', 'Chicago', 'Seattle'].map((c) => <option key={c} className="text-navy-900">{c}</option>)}
      </Select>
      <Button type="submit" variant="gold" size="lg" className="h-12"><KeyRound /> Subscribe</Button>
    </form>
  )
}
