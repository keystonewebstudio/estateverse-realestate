import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'sonner'
import { AlertTriangle, Bot, CheckCircle2, Copy, ImageUp, Loader2, ScanEye, Send, Sparkles, Trash2, User as UserIcon, Wand2 } from 'lucide-react'
import { useCurrentUser, useStore } from '@/store/useStore'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/form'
import { Badge, Card, CardHeader, DemoBadge, EmptyState, PageHeader, Progress, Segmented } from '@/components/ui/misc'
import { SmartImage } from '@/components/ui/SmartImage'
import { PropertyCard } from '@/components/property/PropertyCard'
import { assistantReply, SUGGESTED_QUESTIONS } from '@/lib/ai/assistant'
import { scopedData } from '@/lib/scope'
import type { AgentKey } from '@/types'

const AGENT_KEYS: Record<string, AgentKey> = { 'Property Search Agent': 'search', 'Lead Qualification Agent': 'qualification', 'Property Valuation Agent': 'valuation', 'Appointment Agent': 'appointment', 'Follow-Up Agent': 'followup', 'Document Agent': 'document', 'Recommendation Agent': 'recommendation', 'Broker Agent': 'broker' }
const agentKeyFor = (name?: string): AgentKey => AGENT_KEYS[name ?? ''] ?? 'search'
import { describeParsed, parseQuery, scoreProperties } from '@/lib/ai/search'
import { estimateValue } from '@/lib/ai/valuation'
import { analyzeImage, hammingHex, type ImageAnalysis } from '@/lib/ai/vision'
import { cn, formatTime, priceLabel, uid } from '@/lib/utils'
import { ValuationInputs, ValuationResultView } from './AgentsCenter'
import type { PropertyCategory } from '@/types'
import './AITools.css'

// small markdown: bold, italic, new lines
function Md({ text }: { text: string }) {
  return (
    <>
      {text.split('\n').map((line, i) => (
        <p key={i} className={cn(line.trim() === '' && 'h-2')}>
          {line.split(/(\*\*[^*]+\*\*|_[^_]+_)/g).map((seg, j) =>
            seg.startsWith('**') ? <strong key={j}>{seg.slice(2, -2)}</strong> : seg.startsWith('_') && seg.endsWith('_') && seg.length > 2 ? <em key={j} className="text-muted">{seg.slice(1, -1)}</em> : <span key={j}>{seg}</span>,
          )}
        </p>
      ))}
    </>
  )
}

// assistant
export function AssistantChat({ height = 'calc(100vh - 290px)' }: { height?: string }) {
  const user = useCurrentUser()
  const props = useStore((s) => s.properties)
  const history = useStore((s) => s.chats[s.currentUserId ?? 'guest'])
  const push = useStore((s) => s.pushChat)
  const clear = useStore((s) => s.clearChat)
  const [input, setInput] = useState('')
  const [typing, setTyping] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const msgs = history ?? []
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }) }, [msgs.length, typing])

  const send = async (text: string) => {
    const t = text.trim()
    if (!t || typing) return
    setInput('')
    push({ id: uid('m'), role: 'user', text: t, at: new Date().toISOString() })
    setTyping(true)
    const lastIds = [...msgs].reverse().find((m) => m.propertyIds?.length)?.propertyIds ?? []
    await new Promise((r) => setTimeout(r, 450 + Math.min(700, t.length * 10)))
    const st = useStore.getState()
    const own = scopedData(st, user) // only data this user can see
    let r
    try {
      r = assistantReply(t, {
        user, users: st.users, properties: own.properties, offers: own.offers, appointments: own.appointments, deals: own.deals, leads: own.leads, followUps: own.followUps,
        agreements: own.agreements, leases: own.leases, rentPayments: own.rentPayments, maintenance: own.maintenance, documents: own.documents, openHouses: own.openHouses,
        saved: user ? st.saved[user.id] ?? [] : [], preferences: user ? st.preferences[user.id] : undefined, lastPropertyIds: lastIds,
      })
    } catch {
      r = { text: 'Sorry, something went wrong while answering that. Please try rephrasing.' }
    }
    push({ id: uid('m'), role: 'assistant', text: r.text, at: new Date().toISOString(), propertyIds: r.propertyIds, links: r.links, agent: r.agent })
    useStore.getState().addAgentRun({ agent: agentKeyFor(r.agent), input: t.slice(0, 120), summary: `Assistant (${r.agent ?? 'general'}): ${r.text.replace(/[*_\n]/g, ' ').slice(0, 80)}`, durationMs: 0, success: true })
    setTyping(false)
  }

  return (
    <Card className="assistant-chat chat-card" style={{ '--chat-height': height } as CSSProperties}>
      <div className="chat-estateverse-assistant-row">
        <div className="chat-estateverse-assistant-row-2"><span className="chat-icon-box"><Bot className="size-5" /></span><div><p className="chat-estateverse-assistant-text">EstateVerse Assistant</p><p className="chat-online-demo-ai-text"><span className="chat-dot" /> Online · demo AI integration</p></div></div>
        <div className="chat-row"><DemoBadge className="hidden sm:inline-flex">No external LLM</DemoBadge>{msgs.length > 0 && <Button size="sm" variant="ghost" onClick={() => { clear(); toast('Conversation cleared') }}><Trash2 /> Clear</Button>}</div>
      </div>
      <div className="chat-scroll" aria-live="polite">
        {msgs.length === 0 && (
          <div className="chat-how-can-help-container">
            <Sparkles className="chat-sparkles-icon" />
            <p className="font-display chat-how-can-help-text">How can I help with your move?</p>
            <p className="chat-ask-own-words-note">Ask in your own words. I answer from live EstateVerse data, calculators and a US real-estate knowledge base, and route your question to the right AI agent.</p>
            <div className="chat-grid">{SUGGESTED_QUESTIONS.map((q) => <button key={q} onClick={() => void send(q)} className="chat-btn">{q}</button>)}</div>
          </div>
        )}
        <AnimatePresence initial={false}>
          {msgs.map((m) => (
            <motion.div key={m.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cn('chat-row-2', m.role === 'user' && 'chat-row-2-on')}>
              <span className={cn('chat-icon-box-2', m.role === 'user' ? 'chat-icon-box-2-on' : 'chat-icon-box-2-off')}>{m.role === 'user' ? <UserIcon className="size-4" /> : <Bot className="size-4" />}</span>
              <div className={cn('chat-box', m.role === 'user' && 'chat-box-on')}>
                <div className={cn('chat-box-2', m.role === 'user' ? 'chat-box-2-on' : 'chat-box-2-off')}>
                  <Md text={m.text} />
                </div>
                {m.propertyIds && m.propertyIds.length > 0 && (
                  <div className="chat-row-3">
                    {m.propertyIds.map((id) => { const p = props.find((x) => x.id === id); return p && <Link key={id} to={`/property/${id}`} className="chat-link"><SmartImage src={p.images[0]} alt={p.title} className="h-24" /><div className="p-2"><p className="chat-text">{p.title}</p><p className="ai-tools-note">{priceLabel(p.price, p.listingType)}</p></div></Link> })}
                  </div>
                )}
                {m.links && m.links.length > 0 && <div className="chat-group">{m.links.map((l) => <Link key={l.to + l.label} to={l.to} className="chat-link-2">{l.label} →</Link>)}</div>}
                <p className="chat-note">{m.agent && <span className="chat-label">{m.agent} ·</span>}{formatTime(m.at)}{m.role === 'assistant' && <button onClick={() => { void navigator.clipboard.writeText(m.text); toast.success('Copied') }} className="chat-copy-reply-btn" aria-label="Copy reply"><Copy className="size-3" /></button>}</p>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        {typing && <div className="chat-row-4"><span className="chat-badge"><Bot className="size-4" /></span><div className="typing chat-row-5">{[0, 1, 2].map((i) => <span key={i} className="chat-dot-2" />)}</div></div>}
        <div ref={endRef} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void send(input) }} className="chat-form">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(input) } }} rows={1} placeholder="Ask about homes, prices, neighborhoods or the buying process…" className="max-h-32 min-h-11 resize-none" aria-label="Message" />
        <Button type="submit" size="icon" className="size-11 shrink-0" disabled={!input.trim() || typing} aria-label="Send"><Send /></Button>
      </form>
    </Card>
  )
}

export function AssistantPage() {
  return (
    <div>
      <PageHeader eyebrow="AI" title="AI Real Estate Assistant" description="Conversational help grounded in the shared EstateVerse listing data. Replies are generated by local intent rules and templates; no external language model is called." />
      <AssistantChat />
    </div>
  )
}

// AI search
const EXAMPLES = [
  'Find me a modern 3-bedroom house in Miami under $750,000 with a swimming pool and garage',
  'Condo in Chicago under $900K with a doorman and gym',
  '2 bedroom rental in New York under $5,000 pet friendly',
  'Luxury waterfront villa in Florida over $2M',
  'Historic home in Boston with a fireplace',
]
export function AISearchPanel() {
  const props = useStore((s) => s.properties)
  const addHistory = useStore((s) => s.addSearchHistory)
  const [params] = useSearchParams()
  const [q, setQ] = useState(params.get('q') ?? EXAMPLES[0])
  const [ran, setRan] = useState<string | null>(params.get('q'))
  const [busy, setBusy] = useState(false)
  const live = useMemo(() => props.filter((p) => p.status === 'Active'), [props])
  const pq = useMemo(() => (ran ? parseQuery(ran) : null), [ran])
  const results = useMemo(() => (pq ? scoreProperties(live, pq) : []), [pq, live])
  const strong = results.filter((r) => r.score >= 60)
  const go = async (text = q) => {
    if (text.trim().length < 4) return toast.error('Type what you are looking for')
    setBusy(true); setQ(text)
    await new Promise((r) => setTimeout(r, 700))
    setRan(text); setBusy(false)
    addHistory(text, 'ai', scoreProperties(live, parseQuery(text)).filter((r) => r.score >= 60).length)
  }
  return (
    <div>
      <Card className="p-5">
        <div className="ai-search-stack">
          <div className="ai-search-box"><Wand2 className="ai-search-wand2-icon" /><Textarea rows={2} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void go() } }} className="pl-10 text-[15px]" aria-label="Describe your ideal property" /></div>
          <Button size="lg" variant="gold" onClick={() => void go()} loading={busy} className="md:h-auto"><Sparkles /> Search with AI</Button>
        </div>
        <div className="ai-search-group">{EXAMPLES.slice(1).map((e) => <button key={e} onClick={() => void go(e)} className="ai-search-btn">{e}</button>)}</div>
      </Card>
      {busy && <div className="ai-search-interpreting-request-row"><Loader2 className="ai-search-loader2-icon" /> Interpreting your request…</div>}
      {pq && !busy && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="ai-search-interpreted-requirements-box">
          <Card className="p-5">
            <p className="ai-search-interpreted-requirements-text">Interpreted requirements</p>
            {describeParsed(pq).length === 0 ? <p className="ai-search-structured-criteria-detected-note">No structured criteria detected; try mentioning a city, budget, bedrooms or amenities.</p> : <div className="ai-search-group-2">{describeParsed(pq).map((c, i) => <div key={i} className="ai-search-box-2"><span className="ai-tools-label">{c.label}</span> <b className="ml-1">{c.value}</b></div>)}</div>}
            <p className="ai-search-note">{strong.length ? <>Found <b className="text-fg">{strong.length}</b> strong match{strong.length > 1 ? 'es' : ''} (≥60%). Scores weight location, budget, type, bedrooms and each requested amenity; reasons are listed per result.</> : 'No strong matches; showing the closest alternatives below.'}</p>
          </Card>
          <div className="ai-search-grid">
            {(strong.length ? strong : results.slice(0, 3)).slice(0, 9).map((r, i) => (
              <div key={r.property.id} className="ai-search-stack-2">
                <PropertyCard property={r.property} match={r.score} index={i} />
                <div className="ai-search-box-3">
                  {r.reasons.slice(0, 3).map((x) => <p key={x} className="ai-tools-text"><CheckCircle2 className="ai-search-check-circle2-icon" />{x}</p>)}
                  {r.misses.slice(0, 2).map((x) => <p key={x} className="ai-search-note-2"><AlertTriangle className="ai-search-alert-triangle-icon" />{x}</p>)}
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      )}
    </div>
  )
}

export function AISearchPage() {
  return (
    <div>
      <PageHeader eyebrow="AI" title="AI Natural-Language Property Search" description="Describe your ideal home in plain English. A deterministic local parser extracts the criteria and scores every listing." actions={<DemoBadge>Frontend AI search demonstration</DemoBadge>} />
      <AISearchPanel />
    </div>
  )
}

export function PublicAIPage() {
  const [tab, setTab] = useState<'chat' | 'search'>('chat')
  return (
    <div className="public-ai-estateverse-ai-container">
      <div className="public-ai-estateverse-ai-stack">
        <div><p className="public-ai-estateverse-ai-eyebrow">EstateVerse AI</p><h1 className="public-ai-real-estate-title">Your AI real estate assistant</h1><p className="public-ai-chat-about-homes-note">Chat about homes, compare listings, or search in plain English. Runs locally on demo data, clearly labelled as a simulation.</p></div>
        <Segmented value={tab} onChange={setTab} options={[{ value: 'chat', label: <><Bot className="size-4" /> Assistant</> }, { value: 'search', label: <><Sparkles className="size-4" /> AI Search</> }]} />
      </div>
      {tab === 'chat' ? <AssistantChat height="640px" /> : <AISearchPanel />}
    </div>
  )
}

// valuation
export function ValuationPage() {
  const [v, setV] = useState({ city: 'Austin', category: 'House' as PropertyCategory, sqft: 2400, beds: 4, baths: 3, yearBuilt: 2016, amenities: ['Swimming Pool', 'Garage'] })
  const [res, setRes] = useState<ReturnType<typeof estimateValue> | null>(null)
  const [busy, setBusy] = useState(false)
  const addRun = useStore((s) => s.addAgentRun)
  const run = async () => {
    if (!v.sqft || v.sqft < 200) return toast.error('Enter a living area of at least 200 sq ft')
    if (v.yearBuilt < 1800 || v.yearBuilt > new Date().getFullYear() + 1) return toast.error('Enter a valid year built')
    setBusy(true); setRes(null)
    await new Promise((r) => setTimeout(r, 800))
    const r = estimateValue(v)
    setRes(r); setBusy(false)
    addRun({ agent: 'valuation', input: `${v.sqft} sq ft ${v.category}, ${v.city}`, summary: `Estimate $${r.value.toLocaleString('en-US')}`, durationMs: 800, success: true })
  }
  return (
    <div>
      <PageHeader eyebrow="Valuation" title="Property Valuation" description="Enter a property's details to get an illustrative estimated value, price range and factor breakdown." actions={<DemoBadge>Illustrative estimate, not an ML prediction</DemoBadge>} />
      <div className="ai-tools-grid">
        <Card className="valuation-page-card"><ValuationInputs v={v} setV={setV} /><Button size="lg" variant="gold" className="mt-5 w-full" onClick={run} loading={busy}>Estimate value</Button></Card>
        <Card className="p-5">
          {busy ? <div className="space-y-3"><div className="skeleton valuation-page-box" /><div className="skeleton h-12" /><div className="skeleton h-12" /><div className="skeleton h-12" /></div> : res ? <>
            <p className="valuation-page-input-summary-text">Input summary</p>
            <div className="valuation-page-group">{[v.city, v.category, `${v.sqft.toLocaleString('en-US')} sq ft`, `${v.beds} bd`, `${v.baths} ba`, `Built ${v.yearBuilt}`, ...v.amenities].map((x) => <Badge key={x}>{x}</Badge>)}</div>
            <ValuationResultView r={res} />
          </> : <EmptyState title="No estimate yet" description="Fill in the details and press Estimate value." />}
        </Card>
      </div>
    </div>
  )
}

// image analysis
interface Analysed { id: string; name: string; url: string; a: ImageAnalysis; dupOf?: string; distance?: number }
export function VisionPage() {
  const [items, setItems] = useState<Analysed[]>([])
  const [busy, setBusy] = useState(false)
  const [sel, setSel] = useState<string | null>(null)
  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return
    setBusy(true)
    const next = [...items]
    for (const f of [...files]) {
      if (!f.type.startsWith('image/')) { toast.error(`${f.name} is not an image`); continue }
      try {
        const a = await analyzeImage(f)
        let dupOf: string | undefined, distance: number | undefined
        for (const it of next) { const d = hammingHex(a.dhash, it.a.dhash); if (d <= 6 && (distance === undefined || d < distance)) { dupOf = it.name; distance = d } }
        const entry = { id: uid('img'), name: f.name, url: URL.createObjectURL(f), a, dupOf, distance }
        next.unshift(entry)
        if (dupOf) toast.warning(`Possible duplicate: ${f.name} ≈ ${dupOf}`)
      } catch { toast.error(`Could not analyse ${f.name}`) }
    }
    setItems(next); setSel(next[0]?.id ?? null); setBusy(false)
  }
  const cur = items.find((i) => i.id === sel)
  return (
    <div>
      <PageHeader eyebrow="Computer vision" title="Property Image Analysis" description="Upload listing photos for quality assessment, duplicate detection and a room-type classification demo." actions={<DemoBadge>Room classifier simulated</DemoBadge>} />
      <div className="vision-page-real-pixel-analysis-grid">
        <Card className="vision-page-card"><p className="vision-page-text">Real pixel analysis</p><p className="ai-tools-label">Resolution, brightness, contrast and sharpness (Laplacian variance) are computed from the image's pixels in your browser.</p></Card>
        <Card className="vision-page-card"><p className="vision-page-text">Real duplicate detection</p><p className="ai-tools-label">A 64-bit perceptual difference hash (dHash) is compared across uploads; Hamming distance ≤ 6 flags a likely duplicate.</p></Card>
        <Card className="vision-page-card"><p className="vision-page-simulated-classification-text">Simulated classification</p><p className="ai-tools-label">Bedroom / Kitchen / Living Room / Bathroom / Exterior uses a transparent colour-feature + filename heuristic. No trained deep-learning model is loaded.</p></Card>
      </div>
      <div className="ai-tools-grid">
        <div className="space-y-4">
          <label onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void onFiles(e.dataTransfer.files) }} className="vision-page-label">
            {busy ? <Loader2 className="vision-page-loader2-icon" /> : <ImageUp className="vision-page-image-up-icon" />}
            <p className="vision-page-text-2">{busy ? 'Analysing pixels…' : 'Drop property photos or click to upload'}</p>
            <p className="ai-tools-label">JPG, PNG or WebP · upload the same photo twice to see duplicate detection</p>
            <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { void onFiles(e.target.files); e.target.value = '' }} />
          </label>
          {items.length > 0 && <div className="vision-page-grid">{items.map((it) => <button key={it.id} onClick={() => setSel(it.id)} className={cn('vision-page-btn', sel === it.id ? 'vision-page-btn-on' : 'vision-page-btn-off')}><img src={it.url} alt={it.name} className="vision-page-image" />{it.dupOf && <span className="vision-page-dup-label">DUP</span>}<span className="vision-page-label-2">{it.a.room}</span></button>)}</div>}
        </div>
        <Card>
          {!cur ? <EmptyState icon={ScanEye} title="No image analysed yet" description="Upload a photo to see the analysis." /> : (
            <div>
              <CardHeader title={cur.name} description={`${cur.a.width} × ${cur.a.height}px · ${cur.a.megapixels} MP`} />
              <div className="vision-page-image-quality-box">
                <img src={cur.url} alt={cur.name} className="vision-page-image-2" />
                {cur.dupOf && <div className="vision-page-likely-duplicate-row"><AlertTriangle className="size-4" /> Likely duplicate of <b>{cur.dupOf}</b> (Hamming distance {cur.distance}/64)</div>}
                <div className="vision-page-image-quality-grid">
                  <div className="vision-page-box"><p className="ai-tools-label">Image quality</p><p className="font-display vision-page-text-3">{cur.a.qualityScore}<span className="vision-page-label-3">/100</span></p><Badge tone={cur.a.qualityScore >= 68 ? 'green' : cur.a.qualityScore >= 45 ? 'amber' : 'red'}>{cur.a.qualityLabel}</Badge></div>
                  <div className="vision-page-box"><p className="ai-tools-label">Room classification <span className="text-gold-600">(demo)</span></p><p className="font-display vision-page-text-3">{cur.a.room}</p><p className="ai-tools-note">via {cur.a.roomBasis}</p></div>
                </div>
                <div className="space-y-2">{(Object.entries(cur.a.roomScores) as [string, number][]).sort((a, b) => b[1] - a[1]).map(([k, v]) => <div key={k}><div className="vision-page-row"><span>{k}</span><b>{v}%</b></div><Progress value={v} className="mt-1 h-1.5" tone={k === cur.a.room ? 'gold' : 'navy'} /></div>)}</div>
                <div className="vision-page-grid-2">{[['Brightness', `${cur.a.brightness}/255`], ['Contrast', cur.a.contrast], ['Sharpness', cur.a.sharpness], ['Saturation', cur.a.saturation]].map(([k, v]) => <div key={k as string} className="vision-page-box-2"><p className="ai-tools-note">{k}</p><p className="font-bold">{v}</p></div>)}</div>
                <div><p className="vision-page-assessment-text">Assessment</p>{cur.a.issues.length === 0 ? <p className="vision-page-well-exposed-sharp-text"><CheckCircle2 className="size-4" /> Well exposed, sharp, and listing-ready.</p> : <ul className="vision-page-list">{cur.a.issues.map((x) => <li key={x} className="ai-tools-text"><AlertTriangle className="vision-page-alert-triangle-icon" />{x}</li>)}</ul>}</div>
                <p className="ai-tools-note">dHash: <code>{cur.a.dhash}</code></p>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
