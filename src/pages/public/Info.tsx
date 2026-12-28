import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import {
  ArrowRight, BadgeCheck, Calculator, Camera, Clock, Compass, FileCheck2, HandCoins, Mail, MapPin, MessageSquare, Phone, Search, Star, Target, TrendingUp, Users,
} from 'lucide-react'
import { usePublicProperties, useStore } from '@/store/useStore'
import { SmartImage } from '@/components/ui/SmartImage'
import { Button, buttonVariants } from '@/components/ui/button'
import { Field, Input, Select, Textarea } from '@/components/ui/form'
import { Avatar, Badge, Card, EmptyState } from '@/components/ui/misc'
import { PropertyCard } from '@/components/property/PropertyCard'
import { ABOUT_IMAGE, SELL_IMAGE } from '@/data/images'
import { formatUSD } from '@/lib/utils'
import { estimateValue, METRO_PPSF } from '@/lib/ai/valuation'
import { isWorkingAgent } from '@/lib/permissions'
import type { PropertyCategory } from '@/types'

const fade = { initial: { opacity: 0, y: 20 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true }, transition: { duration: 0.5 } }

export function Sell() {
  const [city, setCity] = useState('Austin')
  const [sqft, setSqft] = useState(2200)
  const [beds, setBeds] = useState(3)
  const [cat, setCat] = useState<PropertyCategory>('House')
  const v = estimateValue({ city, category: cat, sqft: sqft || 1, beds, baths: Math.max(1, beds - 1), yearBuilt: 2010, amenities: [] })
  return (
    <>
      <section className="relative overflow-hidden bg-navy-950 text-white">
        <SmartImage src={SELL_IMAGE} alt="Contemporary home exterior" className="absolute inset-0 h-full w-full opacity-35" />
        <div className="absolute inset-0 bg-gradient-to-r from-navy-950 via-navy-950/80 to-transparent" />
        <div className="relative mx-auto grid max-w-7xl gap-10 px-5 py-20 lg:grid-cols-2 lg:px-8">
          <div>
            <p className="eyebrow mb-4 text-gold-300">Sell with EstateVerse</p>
            <h1 className="text-4xl leading-[1.05] font-medium sm:text-6xl">Sell smarter, with data on your side.</h1>
            <p className="mt-5 max-w-lg text-lg text-white/70">List with a licensed agent, price with an illustrative valuation, manage offers and counter-offers, and register documents with SHA-256 integrity fingerprints.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/register?role=seller" className={buttonVariants({ variant: 'gold', size: 'lg' })}>List your property <ArrowRight /></Link>
              <Link to="/agents" className={buttonVariants({ variant: 'glass', size: 'lg' })}>Talk to an agent</Link>
            </div>
          </div>
          <Card className="p-6 text-fg">
            <div className="flex items-center justify-between"><p className="font-bold">Quick home value estimate</p><Badge tone="gold">Illustrative</Badge></div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <Field label="City"><Select value={city} onChange={(e) => setCity(e.target.value)}>{Object.keys(METRO_PPSF).map((c) => <option key={c}>{c}</option>)}</Select></Field>
              <Field label="Type"><Select value={cat} onChange={(e) => setCat(e.target.value as PropertyCategory)}>{['House', 'Condo', 'Townhouse', 'Apartment', 'Villa', 'Loft'].map((c) => <option key={c}>{c}</option>)}</Select></Field>
              <Field label="Living area (sq ft)"><Input type="number" value={sqft} onChange={(e) => setSqft(+e.target.value)} min={300} /></Field>
              <Field label="Bedrooms"><Input type="number" value={beds} onChange={(e) => setBeds(+e.target.value)} min={0} max={10} /></Field>
            </div>
            <div className="mt-5 rounded-xl bg-navy-900 p-5 text-white dark:bg-navy-950">
              <p className="text-xs text-white/60">Estimated value</p>
              <motion.p key={v.value} initial={{ opacity: 0.4, y: 4 }} animate={{ opacity: 1, y: 0 }} className="font-display text-4xl font-semibold text-gold-300">{formatUSD(v.value)}</motion.p>
              <p className="text-xs text-white/60">Range {formatUSD(v.low)} – {formatUSD(v.high)} · ${v.ppsf}/sq ft</p>
            </div>
            <p className="mt-3 text-[11px] text-muted">Deterministic demo calculation, not an appraisal or a trained ML prediction.</p>
          </Card>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-5 pt-20 lg:px-8">
        <p className="eyebrow mb-3">The process</p>
        <h2 className="mb-10 text-4xl font-semibold">Six steps to sold</h2>
        <div className="grid gap-5 md:grid-cols-3">
          {[
            [Calculator, 'Price it right', 'Start from an illustrative valuation and local comparables.'],
            [Camera, 'Showcase it', 'Upload photos; our image tool checks resolution, exposure and sharpness.'],
            [BadgeCheck, 'Get approved', 'Admins review every listing before it goes live in the marketplace.'],
            [Users, 'Meet buyers', 'Inquiries flow to your agent\'s CRM; viewings book against real availability.'],
            [HandCoins, 'Negotiate', 'Accept, reject or counter, with complete negotiation history.'],
            [FileCheck2, 'Close with confidence', 'Register disclosures and agreements with SHA-256 fingerprints.'],
          ].map(([I, t, d], i) => {
            const Icon = I as typeof Search
            return (
              <motion.div key={t as string} {...fade} transition={{ delay: i * 0.05 }}>
                <Card className="h-full p-6">
                  <div className="flex items-center justify-between"><Icon className="size-6 text-gold-500" /><span className="font-display text-3xl text-navy-200 dark:text-navy-700">0{i + 1}</span></div>
                  <h3 className="mt-4 font-sans text-base font-bold tracking-normal">{t as string}</h3>
                  <p className="mt-1 text-sm text-muted">{d as string}</p>
                </Card>
              </motion.div>
            )
          })}
        </div>
      </section>
    </>
  )
}

export function Agents() {
  const users = useStore((s) => s.users)
  const props = usePublicProperties()
  const [q, setQ] = useState('')
  const [city, setCity] = useState('')
  const agents = users.filter(isWorkingAgent)
  const list = agents.filter((a) => (!city || a.city === city) && (!q || (a.name + (a.specialties ?? []).join(' ')).toLowerCase().includes(q.toLowerCase())))
  return (
    <div className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
      <p className="eyebrow mb-2">Find an agent</p>
      <h1 className="text-4xl font-semibold sm:text-5xl">Licensed experts in every market</h1>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or specialty (e.g. Luxury, Relocation)" className="h-12 flex-1" aria-label="Search agents" />
        <Select value={city} onChange={(e) => setCity(e.target.value)} className="h-12 sm:w-56" aria-label="Filter by city"><option value="">All cities</option>{[...new Set(agents.map((a) => a.city))].map((c) => <option key={c}>{c}</option>)}</Select>
      </div>
      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((a, i) => (
          <motion.div key={a.id} {...fade} transition={{ delay: i * 0.05 }}>
            <Card className="h-full p-6 transition hover:-translate-y-1 hover:shadow-[var(--shadow-lift)]">
              <div className="flex items-center gap-4">
                <Avatar name={a.name} size={64} />
                <div>
                  <p className="text-lg font-bold">{a.name}</p>
                  <p className="text-sm text-muted">{a.title}</p>
                  <p className="flex items-center gap-1 text-xs text-muted"><MapPin className="size-3" /> {a.city}, {a.state}</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5">{(a.specialties ?? []).map((s) => <Badge key={s} tone="gold">{s}</Badge>)}</div>
              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-4 text-center text-sm">
                <div><p className="flex items-center justify-center gap-1 font-bold"><Star className="size-3.5 fill-gold-400 text-gold-400" />{a.licenseState ?? a.state}</p><p className="text-[11px] text-muted">License</p></div>
                <div><p className="font-bold">{a.dealsClosed ?? 0}</p><p className="text-[11px] text-muted">Deals</p></div>
                <div><p className="font-bold">{props.filter((p) => p.agentId === a.id).length}</p><p className="text-[11px] text-muted">Listings</p></div>
              </div>
              <Link to={`/agents/${a.id}`} className={buttonVariants({ variant: 'outline', className: 'mt-5 w-full' })}>View profile</Link>
            </Card>
          </motion.div>
        ))}
      </div>
      {list.length === 0 && <Card className="mt-8"><EmptyState icon={Users} title={agents.length ? 'No agents match your search' : 'No verified agents yet'} /></Card>}
    </div>
  )
}

export function AgentProfile() {
  const { id } = useParams()
  const agent = useStore((s) => s.users.find((u) => u.id === id && isWorkingAgent(u)))
  const props = usePublicProperties()
  const listings = useMemo(() => props.filter((p) => p.agentId === id), [props, id])
  if (!agent) return <div className="mx-auto max-w-3xl px-5 py-24"><Card><EmptyState title="Agent not found" action={<Link to="/agents"><Button>All agents</Button></Link>} /></Card></div>
  return (
    <div className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
      <Card className="flex flex-col gap-6 p-8 md:flex-row md:items-center">
        <Avatar name={agent.name} size={112} className="ring-4 ring-gold-100 dark:ring-gold-500/20" />
        <div className="flex-1">
          <h1 className="text-4xl font-semibold">{agent.name}</h1>
          <p className="text-muted">{agent.title} · {agent.company}</p>
          <p className="mt-2 text-sm">{agent.bio ?? 'Dedicated to delivering a seamless real estate experience.'}</p>
          <div className="mt-3 flex flex-wrap gap-1.5">{(agent.specialties ?? []).map((s) => <Badge key={s} tone="gold">{s}</Badge>)}</div>
        </div>
        <div className="space-y-2 text-sm">
          <p className="flex items-center gap-2"><Phone className="size-4 text-gold-500" /> {agent.phone}</p>
          <p className="flex items-center gap-2"><Mail className="size-4 text-gold-500" /> {agent.email}</p>
          <p className="flex items-center gap-2"><MapPin className="size-4 text-gold-500" /> {agent.city}, {agent.state}</p>
          <p className="flex items-center gap-2"><BadgeCheck className="size-4 text-teal-600" /> {agent.license}</p>
        </div>
      </Card>
      <h2 className="mt-12 mb-6 text-3xl font-semibold">Active listings ({listings.length})</h2>
      {listings.length ? <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{listings.map((p, i) => <PropertyCard key={p.id} property={p} index={i} />)}</div> : <Card><EmptyState title="No active listings right now" /></Card>}
    </div>
  )
}

export function About() {
  return (
    <div>
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 lg:grid-cols-2 lg:px-8">
        <div>
          <p className="eyebrow mb-3">About EstateVerse</p>
          <h1 className="text-4xl leading-tight font-semibold sm:text-5xl">An intelligent brokerage for the American housing market.</h1>
          <p className="mt-5 text-lg leading-relaxed text-muted">EstateVerse is an AI-Powered Intelligent Real Estate Brokerage and Property Management Platform, developed as a Final Year Project. It brings buyers, tenants, sellers, agents and administrators into a single platform supported by eight specialised AI agents, machine-learning style valuation and recommendation, computer-vision image checks and blockchain-style document integrity verification.</p>
          <div className="mt-6 grid grid-cols-3 gap-4">
            {[['4', 'User roles'], ['8', 'AI agents'], ['12', 'US metros']].map(([v, l]) => <div key={l}><p className="font-display text-4xl font-semibold text-gold-500">{v}</p><p className="text-sm text-muted">{l}</p></div>)}
          </div>
        </div>
        <SmartImage src={ABOUT_IMAGE} alt="Bright modern interior" className="aspect-[4/3] rounded-3xl" />
      </section>
      <section className="mx-auto max-w-7xl px-5 lg:px-8">
        <div className="grid gap-5 md:grid-cols-3">
          {[
            [Target, 'Mission', 'Make buying, renting and selling homes faster, fairer and more transparent through responsible AI.'],
            [Compass, 'Approach', 'Agentic AI assists, licensed humans decide. Every automated suggestion is explainable.'],
            [TrendingUp, 'Technology', 'React, TypeScript, Tailwind, Framer Motion, Recharts, Leaflet/OpenStreetMap and the Web Crypto API.'],
          ].map(([I, t, d]) => { const Icon = I as typeof Target; return <Card key={t as string} className="p-6"><Icon className="size-6 text-gold-500" /><h3 className="mt-4 font-sans text-base font-bold tracking-normal">{t as string}</h3><p className="mt-1 text-sm text-muted">{d as string}</p></Card> })}
        </div>
        <Card className="mt-8 p-6">
          <p className="font-bold">About this demonstration</p>
          <p className="mt-2 text-sm text-muted">This is a frontend-only build. Authentication, listings and transactions are stored in your browser's localStorage. AI agents, valuation, recommendations and room classification use deterministic local logic and are labelled as simulations. SHA-256 hashing is real (Web Crypto API); the blockchain ledger is simulated, and no blockchain network is contacted. Document integrity checks confirm a file hasn't changed. They don't establish legal ownership or authenticity.</p>
        </Card>
      </section>
    </div>
  )
}

const contactSchema = z.object({
  name: z.string().min(2, 'Please enter your name'),
  email: z.string().email('Enter a valid email address'),
  phone: z.string().regex(/^$|^\(\d{3}\) \d{3}-\d{4}$/, 'Use (555) 555-5555 format'),
  topic: z.string().min(1, 'Choose a topic'),
  message: z.string().min(15, 'Please write at least 15 characters'),
})
type ContactForm = z.infer<typeof contactSchema>

export function Contact() {
  const [sent, setSent] = useState(false)
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<ContactForm>({ resolver: zodResolver(contactSchema), defaultValues: { topic: '', phone: '' } })
  const send = useStore((s) => s.submitSupportRequest)
  const onSubmit = (d: ContactForm) => {
    const r = send(d)
    if (!r.ok) { toast.error(r.error); return }
    setSent(true)
    toast.success('Message sent to the EstateVerse team')
    reset()
  }
  return (
    <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 lg:grid-cols-[1fr_1.3fr] lg:px-8">
      <div>
        <p className="eyebrow mb-3">Contact</p>
        <h1 className="text-4xl font-semibold sm:text-5xl">Let's talk real estate.</h1>
        <p className="mt-4 text-muted">Questions about buying, selling, or partnering with EstateVerse? Our team responds within one business day.</p>
        <div className="mt-8 space-y-4">
          {[[MapPin, 'Headquarters', '350 Fifth Avenue, Suite 4100, New York, NY 10118'], [Phone, 'Phone', '(212) 555-0100'], [Mail, 'Email', 'hello@estateverse.com'], [Clock, 'Hours', 'Mon–Fri, 9:00 AM – 6:00 PM ET']].map(([I, t, d]) => {
            const Icon = I as typeof Mail
            return <div key={t as string} className="flex gap-4"><span className="grid size-11 place-items-center rounded-xl bg-gold-50 text-gold-600 dark:bg-gold-500/10"><Icon className="size-5" /></span><div><p className="text-sm font-bold">{t as string}</p><p className="text-sm text-muted">{d as string}</p></div></div>
          })}
        </div>
      </div>
      <Card className="p-6 sm:p-8">
        {sent ? (
          <EmptyState icon={MessageSquare} title="Thanks, we'll be in touch" description="Your message is in the administrator's contact inbox. Replies come by email or phone." action={<Button variant="outline" onClick={() => setSent(false)}>Send another message</Button>} />
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
            <Field label="Full name" error={errors.name?.message}><Input {...register('name')} aria-invalid={!!errors.name} /></Field>
            <Field label="Email" error={errors.email?.message}><Input type="email" {...register('email')} aria-invalid={!!errors.email} /></Field>
            <Field label="Phone (optional)" error={errors.phone?.message}><Input placeholder="(555) 555-5555" {...register('phone')} /></Field>
            <Field label="Topic" error={errors.topic?.message}>
              <Select {...register('topic')} aria-invalid={!!errors.topic}><option value="">Select a topic</option><option>Buying a home</option><option>Selling a home</option><option>Renting</option><option>Agent partnership</option><option>Technical support</option></Select>
            </Field>
            <Field label="Message" error={errors.message?.message} className="sm:col-span-2"><Textarea rows={5} {...register('message')} aria-invalid={!!errors.message} /></Field>
            <Button type="submit" size="lg" loading={isSubmitting} className="sm:col-span-2">Send message</Button>
          </form>
        )}
      </Card>
    </div>
  )
}

export function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-5 py-28 text-center">
      <p className="font-display text-8xl font-semibold text-gold-400">404</p>
      <h1 className="mt-4 text-3xl font-semibold">This address isn't on the market</h1>
      <p className="mt-2 text-muted">The page you're looking for doesn't exist or has moved.</p>
      <div className="mt-6 flex gap-2"><Link to="/" className={buttonVariants()}>Go home</Link><Link to="/properties" className={buttonVariants({ variant: 'outline' })}>Browse properties</Link></div>
    </div>
  )
}
