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
import './Info.css'

const fade = { initial: { opacity: 0, y: 20 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true }, transition: { duration: 0.5 } }

export function Sell() {
  const [city, setCity] = useState('Austin')
  const [sqft, setSqft] = useState(2200)
  const [beds, setBeds] = useState(3)
  const [cat, setCat] = useState<PropertyCategory>('House')
  const v = estimateValue({ city, category: cat, sqft: sqft || 1, beds, baths: Math.max(1, beds - 1), yearBuilt: 2010, amenities: [] })
  return (
    <>
      <section className="sell-estateverse-section">
        <SmartImage src={SELL_IMAGE} alt="Contemporary home exterior" className="absolute inset-0 h-full w-full opacity-35" />
        <div className="sell-overlay" />
        <div className="sell-estateverse-grid">
          <div>
            <p className="sell-estateverse-eyebrow">Sell with EstateVerse</p>
            <h1 className="sell-smarter-data-title">Sell smarter, with data on your side.</h1>
            <p className="sell-list-licensed-agent-text">List with a licensed agent, price with an illustrative valuation, manage offers and counter-offers, and register documents with SHA-256 integrity fingerprints.</p>
            <div className="sell-group">
              <Link to="/register?role=seller" className={buttonVariants({ variant: 'gold', size: 'lg' })}>List your property <ArrowRight /></Link>
              <Link to="/agents" className={buttonVariants({ variant: 'glass', size: 'lg' })}>Talk to an agent</Link>
            </div>
          </div>
          <Card className="sell-quick-home-value-card">
            <div className="sell-row"><p className="font-bold">Quick home value estimate</p><Badge tone="gold">Illustrative</Badge></div>
            <div className="sell-grid">
              <Field label="City"><Select value={city} onChange={(e) => setCity(e.target.value)}>{Object.keys(METRO_PPSF).map((c) => <option key={c}>{c}</option>)}</Select></Field>
              <Field label="Type"><Select value={cat} onChange={(e) => setCat(e.target.value as PropertyCategory)}>{['House', 'Condo', 'Townhouse', 'Apartment', 'Villa', 'Loft'].map((c) => <option key={c}>{c}</option>)}</Select></Field>
              <Field label="Living area (sq ft)"><Input type="number" value={sqft} onChange={(e) => setSqft(+e.target.value)} min={300} /></Field>
              <Field label="Bedrooms"><Input type="number" value={beds} onChange={(e) => setBeds(+e.target.value)} min={0} max={10} /></Field>
            </div>
            <div className="sell-estimated-value-box">
              <p className="sell-text">Estimated value</p>
              <motion.p key={v.value} initial={{ opacity: 0.4, y: 4 }} animate={{ opacity: 1, y: 0 }} className="font-display sell-text-2">{formatUSD(v.value)}</motion.p>
              <p className="sell-text">Range {formatUSD(v.low)} – {formatUSD(v.high)} · ${v.ppsf}/sq ft</p>
            </div>
            <p className="sell-deterministic-demo-calculation-note">Deterministic demo calculation, not an appraisal or a trained ML prediction.</p>
          </Card>
        </div>
      </section>
      <section className="sell-process-section">
        <p className="info-eyebrow">The process</p>
        <h2 className="sell-six-steps-sold-heading">Six steps to sold</h2>
        <div className="info-grid">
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
                <Card className="sell-card">
                  <div className="sell-row"><Icon className="info-icon" /><span className="font-display sell-label">0{i + 1}</span></div>
                  <h3 className="info-subheading">{t as string}</h3>
                  <p className="info-note">{d as string}</p>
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
    <div className="info-container">
      <p className="agents-page-find-agent-eyebrow">Find an agent</p>
      <h1 className="info-title">Licensed experts in every market</h1>
      <div className="agents-page-stack">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or specialty (e.g. Luxury, Relocation)" className="h-12 flex-1" aria-label="Search agents" />
        <Select value={city} onChange={(e) => setCity(e.target.value)} className="h-12 sm:w-56" aria-label="Filter by city"><option value="">All cities</option>{[...new Set(agents.map((a) => a.city))].map((c) => <option key={c}>{c}</option>)}</Select>
      </div>
      <div className="agents-page-grid">
        {list.map((a, i) => (
          <motion.div key={a.id} {...fade} transition={{ delay: i * 0.05 }}>
            <Card className="h-full p-6 transition hover:-translate-y-1 hover:shadow-[var(--shadow-lift)]">
              <div className="agents-page-row">
                <Avatar name={a.name} size={64} />
                <div>
                  <p className="agents-page-text">{a.name}</p>
                  <p className="info-note-2">{a.title}</p>
                  <p className="agents-page-note"><MapPin className="size-3" /> {a.city}, {a.state}</p>
                </div>
              </div>
              <div className="agents-page-group">{(a.specialties ?? []).map((s) => <Badge key={s} tone="gold">{s}</Badge>)}</div>
              <div className="agents-page-license-grid">
                <div><p className="agents-page-text-2"><Star className="agents-page-star-icon" />{a.licenseState ?? a.state}</p><p className="agents-page-note-2">License</p></div>
                <div><p className="font-bold">{a.dealsClosed ?? 0}</p><p className="agents-page-note-2">Deals</p></div>
                <div><p className="font-bold">{props.filter((p) => p.agentId === a.id).length}</p><p className="agents-page-note-2">Listings</p></div>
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
  if (!agent) return <div className="agent-profile-container"><Card><EmptyState title="Agent not found" action={<Link to="/agents"><Button>All agents</Button></Link>} /></Card></div>
  return (
    <div className="info-container">
      <Card className="agent-profile-card">
        <Avatar name={agent.name} size={112} className="agent-profile-avatar" />
        <div className="flex-1">
          <h1 className="agent-profile-title">{agent.name}</h1>
          <p className="text-muted">{agent.title} · {agent.company}</p>
          <p className="agent-profile-text">{agent.bio ?? 'Dedicated to delivering a seamless real estate experience.'}</p>
          <div className="agent-profile-group">{(agent.specialties ?? []).map((s) => <Badge key={s} tone="gold">{s}</Badge>)}</div>
        </div>
        <div className="agent-profile-box">
          <p className="agent-profile-text-2"><Phone className="agent-profile-phone-icon" /> {agent.phone}</p>
          <p className="agent-profile-text-2"><Mail className="agent-profile-phone-icon" /> {agent.email}</p>
          <p className="agent-profile-text-2"><MapPin className="agent-profile-phone-icon" /> {agent.city}, {agent.state}</p>
          <p className="agent-profile-text-2"><BadgeCheck className="agent-profile-badge-check-icon" /> {agent.license}</p>
        </div>
      </Card>
      <h2 className="agent-profile-active-listings-heading">Active listings ({listings.length})</h2>
      {listings.length ? <div className="agent-profile-grid">{listings.map((p, i) => <PropertyCard key={p.id} property={p} index={i} />)}</div> : <Card><EmptyState title="No active listings right now" /></Card>}
    </div>
  )
}

export function About() {
  return (
    <div>
      <section className="about-estateverse-section">
        <div>
          <p className="info-eyebrow">About EstateVerse</p>
          <h1 className="about-intelligent-brokerage-american-title">An intelligent brokerage for the American housing market.</h1>
          <p className="about-estateverse-ai-powered-note">EstateVerse is an AI-Powered Intelligent Real Estate Brokerage and Property Management Platform, developed as a Final Year Project. It brings buyers, tenants, sellers, agents and administrators into a single platform supported by eight specialised AI agents, machine-learning style valuation and recommendation, computer-vision image checks and blockchain-style document integrity verification.</p>
          <div className="about-grid">
            {[['4', 'User roles'], ['8', 'AI agents'], ['12', 'US metros']].map(([v, l]) => <div key={l}><p className="font-display about-text">{v}</p><p className="info-note-2">{l}</p></div>)}
          </div>
        </div>
        <SmartImage src={ABOUT_IMAGE} alt="Bright modern interior" className="about-image" />
      </section>
      <section className="about-demonstration-section">
        <div className="info-grid">
          {[
            [Target, 'Mission', 'Make buying, renting and selling homes faster, fairer and more transparent through responsible AI.'],
            [Compass, 'Approach', 'Agentic AI assists, licensed humans decide. Every automated suggestion is explainable.'],
            [TrendingUp, 'Technology', 'React, TypeScript, Tailwind, Framer Motion, Recharts, Leaflet/OpenStreetMap and the Web Crypto API.'],
          ].map(([I, t, d]) => { const Icon = I as typeof Target; return <Card key={t as string} className="p-6"><Icon className="info-icon" /><h3 className="info-subheading">{t as string}</h3><p className="info-note">{d as string}</p></Card> })}
        </div>
        <Card className="about-demonstration-card">
          <p className="font-bold">About this demonstration</p>
          <p className="about-frontend-only-build-note">This is a frontend-only build. Authentication, listings and transactions are stored in your browser's localStorage. AI agents, valuation, recommendations and room classification use deterministic local logic and are labelled as simulations. SHA-256 hashing is real (Web Crypto API); the blockchain ledger is simulated, and no blockchain network is contacted. Document integrity checks confirm a file hasn't changed. They don't establish legal ownership or authenticity.</p>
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
    <div className="contact-grid">
      <div>
        <p className="info-eyebrow">Contact</p>
        <h1 className="info-title">Let's talk real estate.</h1>
        <p className="contact-questions-about-buying-note">Questions about buying, selling, or partnering with EstateVerse? Our team responds within one business day.</p>
        <div className="contact-box">
          {[[MapPin, 'Headquarters', '350 Fifth Avenue, Suite 4100, New York, NY 10118'], [Phone, 'Phone', '(212) 555-0100'], [Mail, 'Email', 'hello@estateverse.com'], [Clock, 'Hours', 'Mon–Fri, 9:00 AM – 6:00 PM ET']].map(([I, t, d]) => {
            const Icon = I as typeof Mail
            return <div key={t as string} className="contact-row"><span className="contact-icon-box"><Icon className="size-5" /></span><div><p className="contact-text">{t as string}</p><p className="info-note-2">{d as string}</p></div></div>
          })}
        </div>
      </div>
      <Card className="contact-card">
        {sent ? (
          <EmptyState icon={MessageSquare} title="Thanks, we'll be in touch" description="Your message is in the administrator's contact inbox. Replies come by email or phone." action={<Button variant="outline" onClick={() => setSent(false)}>Send another message</Button>} />
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="contact-form" noValidate>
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
    <div className="not-found-address-isnt-market-stack">
      <p className="font-display not-found-text">404</p>
      <h1 className="not-found-address-isnt-market-title">This address isn't on the market</h1>
      <p className="not-found-page-youre-looking-note">The page you're looking for doesn't exist or has moved.</p>
      <div className="not-found-row"><Link to="/" className={buttonVariants()}>Go home</Link><Link to="/properties" className={buttonVariants({ variant: 'outline' })}>Browse properties</Link></div>
    </div>
  )
}
