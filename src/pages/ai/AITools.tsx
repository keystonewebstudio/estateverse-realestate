import { useEffect, useMemo, useRef, useState } from 'react'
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

/* ---------------- tiny markdown (bold, italics, newlines) ---------------- */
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

/* ================= ASSISTANT ================= */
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
    const own = scopedData(st, user) // the assistant only ever sees what this user may see
    let r
    try {
      r = assistantReply(t, {
        user, users: st.users, properties: own.properties, offers: own.offers, appointments: own.appointments, deals: own.deals, leads: own.leads, followUps: own.followUps,
        agreements: own.agreements, leases: own.leases, rentPayments: own.rentPayments, maintenance: own.maintenance, documents: own.documents,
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
    <Card className="flex flex-col overflow-hidden" style={{ height }}>
      <div className="flex items-center justify-between border-b border-line px-5 py-3">
        <div className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-xl bg-teal-600 text-white"><Bot className="size-5" /></span><div><p className="text-sm font-bold">EstateVerse Assistant</p><p className="flex items-center gap-1 text-[11px] text-emerald-600"><span className="size-1.5 rounded-full bg-emerald-500" /> Online · demo AI integration</p></div></div>
        <div className="flex items-center gap-2"><DemoBadge className="hidden sm:inline-flex">No external LLM</DemoBadge>{msgs.length > 0 && <Button size="sm" variant="ghost" onClick={() => { clear(); toast('Conversation cleared') }}><Trash2 /> Clear</Button>}</div>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto p-5 scrollbar-thin" aria-live="polite">
        {msgs.length === 0 && (
          <div className="mx-auto max-w-lg py-6 text-center">
            <Sparkles className="mx-auto size-8 text-gold-500" />
            <p className="mt-3 font-display text-2xl font-semibold">How can I help with your move?</p>
            <p className="mt-1 text-sm text-muted">Ask in your own words. I answer from live EstateVerse data, calculators and a US real-estate knowledge base, and route your question to the right AI agent.</p>
            <div className="mt-5 grid gap-2 sm:grid-cols-2">{SUGGESTED_QUESTIONS.map((q) => <button key={q} onClick={() => void send(q)} className="rounded-xl border border-line px-3 py-2.5 text-left text-[13px] transition hover:border-gold-400 hover:bg-gold-50 dark:hover:bg-gold-500/5">{q}</button>)}</div>
          </div>
        )}
        <AnimatePresence initial={false}>
          {msgs.map((m) => (
            <motion.div key={m.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cn('flex gap-3', m.role === 'user' && 'flex-row-reverse')}>
              <span className={cn('grid size-8 shrink-0 place-items-center rounded-full', m.role === 'user' ? 'bg-navy-900 text-white dark:bg-gold-400 dark:text-navy-950' : 'bg-teal-600 text-white')}>{m.role === 'user' ? <UserIcon className="size-4" /> : <Bot className="size-4" />}</span>
              <div className={cn('max-w-[85%]', m.role === 'user' && 'text-right')}>
                <div className={cn('inline-block rounded-2xl px-4 py-2.5 text-left text-sm leading-relaxed', m.role === 'user' ? 'rounded-tr-sm bg-navy-900 text-white dark:bg-gold-400 dark:text-navy-950' : 'rounded-tl-sm surface-2')}>
                  <Md text={m.text} />
                </div>
                {m.propertyIds && m.propertyIds.length > 0 && (
                  <div className="mt-2 flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
                    {m.propertyIds.map((id) => { const p = props.find((x) => x.id === id); return p && <Link key={id} to={`/property/${id}`} className="w-48 shrink-0 overflow-hidden rounded-xl border border-line surface text-left transition hover:border-gold-400"><SmartImage src={p.images[0]} alt={p.title} className="h-24" /><div className="p-2"><p className="truncate text-xs font-bold">{p.title}</p><p className="text-[11px] text-muted">{priceLabel(p.price, p.listingType)}</p></div></Link> })}
                  </div>
                )}
                {m.links && m.links.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{m.links.map((l) => <Link key={l.to + l.label} to={l.to} className="rounded-full border border-line px-3 py-1 text-[11px] font-bold hover:border-gold-400 hover:text-gold-700">{l.label} →</Link>)}</div>}
                <p className="mt-1 text-[10px] text-muted">{m.agent && <span className="mr-1.5 font-bold text-teal-700 dark:text-teal-300">{m.agent} ·</span>}{formatTime(m.at)}{m.role === 'assistant' && <button onClick={() => { void navigator.clipboard.writeText(m.text); toast.success('Copied') }} className="ml-2 inline-flex items-center gap-0.5 hover:text-fg" aria-label="Copy reply"><Copy className="size-3" /></button>}</p>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        {typing && <div className="flex gap-3"><span className="grid size-8 place-items-center rounded-full bg-teal-600 text-white"><Bot className="size-4" /></span><div className="typing flex gap-1 rounded-2xl rounded-tl-sm surface-2 px-4 py-3.5">{[0, 1, 2].map((i) => <span key={i} className="size-2 rounded-full bg-[var(--muted)]" />)}</div></div>}
        <div ref={endRef} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void send(input) }} className="flex items-end gap-2 border-t border-line p-3">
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

/* ================= NL SEARCH ================= */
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
        <div className="flex flex-col gap-3 md:flex-row">
          <div className="relative flex-1"><Wand2 className="absolute top-3.5 left-3.5 size-4 text-gold-500" /><Textarea rows={2} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void go() } }} className="pl-10 text-[15px]" aria-label="Describe your ideal property" /></div>
          <Button size="lg" variant="gold" onClick={() => void go()} loading={busy} className="md:h-auto"><Sparkles /> Search with AI</Button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">{EXAMPLES.slice(1).map((e) => <button key={e} onClick={() => void go(e)} className="rounded-full border border-line px-3 py-1 text-xs text-muted transition hover:border-gold-400 hover:text-fg">{e}</button>)}</div>
      </Card>
      {busy && <div className="mt-6 flex items-center gap-2 text-sm text-muted"><Loader2 className="size-4 animate-spin" /> Interpreting your request…</div>}
      {pq && !busy && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-6 space-y-6">
          <Card className="p-5">
            <p className="mb-3 text-sm font-bold">Interpreted requirements</p>
            {describeParsed(pq).length === 0 ? <p className="text-sm text-muted">No structured criteria detected; try mentioning a city, budget, bedrooms or amenities.</p> : <div className="flex flex-wrap gap-2">{describeParsed(pq).map((c, i) => <div key={i} className="rounded-xl surface-2 px-3 py-1.5 text-sm"><span className="text-xs text-muted">{c.label}</span> <b className="ml-1">{c.value}</b></div>)}</div>}
            <p className="mt-4 text-sm text-muted">{strong.length ? <>Found <b className="text-fg">{strong.length}</b> strong match{strong.length > 1 ? 'es' : ''} (≥60%). Scores weight location, budget, type, bedrooms and each requested amenity; reasons are listed per result.</> : 'No strong matches; showing the closest alternatives below.'}</p>
          </Card>
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {(strong.length ? strong : results.slice(0, 3)).slice(0, 9).map((r, i) => (
              <div key={r.property.id} className="flex flex-col">
                <PropertyCard property={r.property} match={r.score} index={i} />
                <div className="-mt-2 rounded-b-2xl border border-t-0 border-line px-4 pt-4 pb-3 text-xs">
                  {r.reasons.slice(0, 3).map((x) => <p key={x} className="flex gap-1.5"><CheckCircle2 className="size-3.5 shrink-0 text-teal-600" />{x}</p>)}
                  {r.misses.slice(0, 2).map((x) => <p key={x} className="flex gap-1.5 text-muted"><AlertTriangle className="size-3.5 shrink-0 text-amber-500" />{x}</p>)}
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
    <div className="mx-auto max-w-6xl px-5 py-10 lg:px-8">
      <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div><p className="eyebrow mb-2">EstateVerse AI</p><h1 className="text-4xl font-semibold sm:text-5xl">Your AI real estate assistant</h1><p className="mt-2 max-w-xl text-muted">Chat about homes, compare listings, or search in plain English. Runs locally on demo data, clearly labelled as a simulation.</p></div>
        <Segmented value={tab} onChange={setTab} options={[{ value: 'chat', label: <><Bot className="size-4" /> Assistant</> }, { value: 'search', label: <><Sparkles className="size-4" /> AI Search</> }]} />
      </div>
      {tab === 'chat' ? <AssistantChat height="640px" /> : <AISearchPanel />}
    </div>
  )
}

/* ================= VALUATION ================= */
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
      <div className="grid gap-6 xl:grid-cols-[1fr_1.1fr]">
        <Card className="h-fit p-5"><ValuationInputs v={v} setV={setV} /><Button size="lg" variant="gold" className="mt-5 w-full" onClick={run} loading={busy}>Estimate value</Button></Card>
        <Card className="p-5">
          {busy ? <div className="space-y-3"><div className="skeleton h-24 rounded-2xl" /><div className="skeleton h-12" /><div className="skeleton h-12" /><div className="skeleton h-12" /></div> : res ? <>
            <p className="mb-4 text-sm font-bold">Input summary</p>
            <div className="mb-5 flex flex-wrap gap-1.5">{[v.city, v.category, `${v.sqft.toLocaleString('en-US')} sq ft`, `${v.beds} bd`, `${v.baths} ba`, `Built ${v.yearBuilt}`, ...v.amenities].map((x) => <Badge key={x}>{x}</Badge>)}</div>
            <ValuationResultView r={res} />
          </> : <EmptyState title="No estimate yet" description="Fill in the details and press Estimate value." />}
        </Card>
      </div>
    </div>
  )
}

/* ================= COMPUTER VISION ================= */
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
      <div className="mb-6 grid gap-3 md:grid-cols-3">
        <Card className="p-4 text-sm"><p className="font-bold text-teal-700 dark:text-teal-300">Real pixel analysis</p><p className="text-xs text-muted">Resolution, brightness, contrast and sharpness (Laplacian variance) are computed from the image's pixels in your browser.</p></Card>
        <Card className="p-4 text-sm"><p className="font-bold text-teal-700 dark:text-teal-300">Real duplicate detection</p><p className="text-xs text-muted">A 64-bit perceptual difference hash (dHash) is compared across uploads; Hamming distance ≤ 6 flags a likely duplicate.</p></Card>
        <Card className="p-4 text-sm"><p className="font-bold text-gold-700 dark:text-gold-300">Simulated classification</p><p className="text-xs text-muted">Bedroom / Kitchen / Living Room / Bathroom uses a transparent colour-feature + filename heuristic. No trained deep-learning model is loaded.</p></Card>
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_1.1fr]">
        <div className="space-y-4">
          <label onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void onFiles(e.dataTransfer.files) }} className="card flex cursor-pointer flex-col items-center border-2 border-dashed p-10 text-center transition hover:border-gold-400">
            {busy ? <Loader2 className="size-10 animate-spin text-gold-500" /> : <ImageUp className="size-10 text-gold-500" />}
            <p className="mt-3 font-bold">{busy ? 'Analysing pixels…' : 'Drop property photos or click to upload'}</p>
            <p className="text-xs text-muted">JPG, PNG or WebP · upload the same photo twice to see duplicate detection</p>
            <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { void onFiles(e.target.files); e.target.value = '' }} />
          </label>
          {items.length > 0 && <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">{items.map((it) => <button key={it.id} onClick={() => setSel(it.id)} className={cn('relative overflow-hidden rounded-xl ring-2 transition', sel === it.id ? 'ring-gold-400' : 'ring-transparent')}><img src={it.url} alt={it.name} className="aspect-square w-full object-cover" />{it.dupOf && <span className="absolute top-1 right-1 rounded bg-red-600 px-1.5 text-[10px] font-bold text-white">DUP</span>}<span className="absolute inset-x-0 bottom-0 bg-navy-950/70 px-1.5 py-0.5 text-[10px] text-white">{it.a.room}</span></button>)}</div>}
        </div>
        <Card>
          {!cur ? <EmptyState icon={ScanEye} title="No image analysed yet" description="Upload a photo to see the analysis." /> : (
            <div>
              <CardHeader title={cur.name} description={`${cur.a.width} × ${cur.a.height}px · ${cur.a.megapixels} MP`} />
              <div className="space-y-5 p-5">
                <img src={cur.url} alt={cur.name} className="max-h-64 w-full rounded-xl object-cover" />
                {cur.dupOf && <div className="flex items-center gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300"><AlertTriangle className="size-4" /> Likely duplicate of <b>{cur.dupOf}</b> (Hamming distance {cur.distance}/64)</div>}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl surface-2 p-4"><p className="text-xs text-muted">Image quality</p><p className="font-display text-3xl font-semibold">{cur.a.qualityScore}<span className="text-base text-muted">/100</span></p><Badge tone={cur.a.qualityScore >= 68 ? 'green' : cur.a.qualityScore >= 45 ? 'amber' : 'red'}>{cur.a.qualityLabel}</Badge></div>
                  <div className="rounded-xl surface-2 p-4"><p className="text-xs text-muted">Room classification <span className="text-gold-600">(demo)</span></p><p className="font-display text-3xl font-semibold">{cur.a.room}</p><p className="text-[11px] text-muted">via {cur.a.roomBasis}</p></div>
                </div>
                <div className="space-y-2">{(Object.entries(cur.a.roomScores) as [string, number][]).sort((a, b) => b[1] - a[1]).map(([k, v]) => <div key={k}><div className="flex justify-between text-xs"><span>{k}</span><b>{v}%</b></div><Progress value={v} className="mt-1 h-1.5" tone={k === cur.a.room ? 'gold' : 'navy'} /></div>)}</div>
                <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">{[['Brightness', `${cur.a.brightness}/255`], ['Contrast', cur.a.contrast], ['Sharpness', cur.a.sharpness], ['Saturation', cur.a.saturation]].map(([k, v]) => <div key={k as string} className="rounded-lg border border-line p-2.5"><p className="text-[11px] text-muted">{k}</p><p className="font-bold">{v}</p></div>)}</div>
                <div><p className="mb-1.5 text-sm font-bold">Assessment</p>{cur.a.issues.length === 0 ? <p className="flex items-center gap-1.5 text-sm text-teal-600"><CheckCircle2 className="size-4" /> Well exposed, sharp, and listing-ready.</p> : <ul className="space-y-1 text-sm">{cur.a.issues.map((x) => <li key={x} className="flex gap-1.5"><AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-amber-500" />{x}</li>)}</ul>}</div>
                <p className="text-[11px] text-muted">dHash: <code>{cur.a.dhash}</code></p>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
