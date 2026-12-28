import { useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'sonner'
import {
  ArrowLeft, Bot, Calculator, CalendarCheck2, CheckCircle2, Circle, Cpu, FileSearch, History, Loader2, Play, Search, Star, Target, Terminal, Workflow, type LucideIcon,
} from 'lucide-react'
import { useCurrentUser, useStore } from '@/store/useStore'
import { useDb, useScoped } from '@/store/useScoped'
import { clientBuyerIds } from '@/lib/scope'
import { Button } from '@/components/ui/button'
import { Field, Input, Select, Textarea } from '@/components/ui/form'
import { Badge, Card, CardHeader, DemoBadge, EmptyState, PageHeader, Progress } from '@/components/ui/misc'
import { SmartImage } from '@/components/ui/SmartImage'
import { TIME_SLOTS } from '@/components/property/ActionDialogs'
import { managedAgentIds } from '@/lib/permissions'
import { describeParsed, parseQuery, scoreProperties } from '@/lib/ai/search'
import { scoreLead, recommend } from '@/lib/ai/recommend'
import { estimateValue, METRO_PPSF } from '@/lib/ai/valuation'
import { analyzePipeline } from '@/lib/ai/assistant'
import { extractFields, guessCategory, missingFields, summarize } from '@/lib/ai/documents'
import { addDays, cn, formatDate, formatTime, formatUSD, isoDate, priceLabel, sleep, timeAgo } from '@/lib/utils'
import type { AgentKey, PropertyCategory, User } from '@/types'

type Log = { t: number; msg: string; level: 'info' | 'ok' | 'warn' }
interface AgentDef { key: AgentKey; name: string; icon: LucideIcon; tagline: string; description: string; steps: string[] }

export const AGENTS: AgentDef[] = [
  { key: 'search', name: 'Property Search Agent', icon: Search, tagline: 'Natural language → structured filters', description: 'Parses a plain-English request into location, budget, type, rooms and amenities, then scores every listing in the dataset.', steps: ['Tokenise request', 'Extract entities (location, budget, rooms)', 'Map amenities & property type', 'Score listings against criteria', 'Rank & explain results'] },
  { key: 'qualification', name: 'Lead Qualification Agent', icon: Target, tagline: 'Score & route CRM leads', description: 'Evaluates budget, timeline, pre-approval, source quality and engagement to produce a 0–100 score, a status and a recommended CRM stage.', steps: ['Load lead profile', 'Evaluate financial readiness', 'Evaluate intent & timeline', 'Compute weighted score', 'Update CRM record'] },
  { key: 'valuation', name: 'Property Valuation Agent', icon: Calculator, tagline: 'Illustrative price estimate', description: 'Applies a transparent, deterministic hedonic-style formula (metro $/sq ft benchmark × type, age, layout and amenity factors).', steps: ['Look up metro benchmark', 'Apply property-type factor', 'Apply age adjustment', 'Apply layout & amenity premiums', 'Compute range & confidence'] },
  { key: 'appointment', name: 'Appointment Agent', icon: CalendarCheck2, tagline: 'Book, move or cancel viewings', description: 'Checks the listing agent\'s demo calendar, finds the nearest free slot and creates, reschedules or cancels appointments, with notifications.', steps: ['Resolve property & agent', 'Load agent calendar', 'Check slot availability', 'Resolve conflicts', 'Commit & notify'] },
  { key: 'followup', name: 'Follow-Up Agent', icon: Workflow, tagline: 'Draft & schedule follow-ups', description: 'Writes a personalised follow-up for a lead based on its stage and interests, and saves a dated reminder in the CRM.', steps: ['Load lead context', 'Select follow-up strategy', 'Draft personalised message', 'Choose timing', 'Save reminder'] },
  { key: 'document', name: 'Document Agent', icon: FileSearch, tagline: 'Extract, summarise, check', description: 'Extracts key fields from text documents, produces a summary and flags missing information for the document category.', steps: ['Read document text', 'Classify document type', 'Extract key fields', 'Summarise', 'Run missing-field checklist'] },
  { key: 'recommendation', name: 'Recommendation Agent', icon: Star, tagline: 'Rank homes for a buyer', description: 'Ranks active listings for a buyer using stated preferences plus affinity to the buyer\'s saved properties.', steps: ['Load buyer profile', 'Load saved-property signals', 'Compute feature similarity', 'Rank candidates', 'Explain top matches'] },
  { key: 'broker', name: 'Broker Agent', icon: Bot, tagline: 'Pipeline intelligence', description: 'Analyses CRM data to summarise the pipeline, rank lead priorities, flag stale leads and suggest next-best actions.', steps: ['Load CRM pipeline', 'Aggregate stage metrics', 'Detect stale leads', 'Prioritise hot leads', 'Generate action plan'] },
]

export function AgentsCenter() {
  const user = useCurrentUser()!
  const runs = useStore((s) => s.agentRuns).filter((r) => user.role === 'admin' || r.userId === user.id)
  const enabled = useStore((s) => s.config.aiAgentsEnabled)
  return (
    <div>
      <PageHeader eyebrow="Agentic AI" title="AI Agents Center" description="Eight specialised agents from the EstateVerse proposal. Each runs locally and deterministically, performs real operations on the shared demo data, and logs every execution." actions={<DemoBadge>Local deterministic agents · no external LLM</DemoBadge>} />
      {!enabled && <Card className="mb-5 border-red-300 p-4 text-sm text-red-700 dark:text-red-300">AI agents are currently disabled by an administrator (System Configuration).</Card>}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {AGENTS.map((a, i) => {
          const n = runs.filter((r) => r.agent === a.key).length
          return (
            <motion.div key={a.key} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
              <Link to={`/dashboard/ai/agents/${a.key}`} className="card group flex h-full flex-col p-5 transition hover:-translate-y-1 hover:border-gold-300 hover:shadow-[var(--shadow-lift)]">
                <div className="flex items-center justify-between"><span className="grid size-11 place-items-center rounded-xl bg-navy-900 text-gold-300 transition group-hover:bg-gold-400 group-hover:text-navy-950 dark:bg-white/5"><a.icon className="size-5" /></span><span className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-600"><span className="size-1.5 rounded-full bg-emerald-500" />{enabled ? 'Ready' : 'Off'}</span></div>
                <p className="mt-4 font-bold">{a.name}</p>
                <p className="text-xs font-semibold text-gold-600 dark:text-gold-300">{a.tagline}</p>
                <p className="mt-2 flex-1 text-[13px] text-muted">{a.description}</p>
                <p className="mt-4 text-xs text-muted">{n} run{n === 1 ? '' : 's'}</p>
              </Link>
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}

/* ---------------- runner ---------------- */
export function AgentRunner() {
  const { key } = useParams()
  const def = AGENTS.find((a) => a.key === key)
  const user = useCurrentUser()!
  const cfg = useStore((s) => s.config)
  const addRun = useStore((s) => s.addAgentRun)
  const runs = useStore((s) => s.agentRuns)
  const [stepIdx, setStepIdx] = useState(-1)
  const [logs, setLogs] = useState<Log[]>([])
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<React.ReactNode>(null)
  const t0 = useRef(0)
  const formRef = useRef<() => Promise<{ input: string; summary: string; result: React.ReactNode; logs: string[] } | null>>(null)

  const all = useStore((s) => s)
  if (!def) return <Card><EmptyState title="Unknown agent" action={<Link to="/dashboard/ai/agents"><Button>All agents</Button></Link>} /></Card>
  const missing = agentPrerequisite(def.key, all, user)
  const history = runs.filter((r) => r.agent === def.key && (user.role === 'admin' || r.userId === user.id)).slice(0, 8)
  const log = (msg: string, level: Log['level'] = 'info') => setLogs((l) => [...l, { t: Date.now() - t0.current, msg, level }])

  const run = async () => {
    if (!cfg.aiAgentsEnabled) return toast.error('AI agents are disabled by the administrator.')
    if (!formRef.current) return
    setRunning(true); setResult(null); setLogs([]); setStepIdx(0)
    t0.current = Date.now()
    log(`▶ ${def.name} started by ${user.name}`)
    const per = Math.max(120, cfg.demoLatencyMs / def.steps.length)
    let out: Awaited<ReturnType<NonNullable<typeof formRef.current>>> = null
    try {
      for (let i = 0; i < def.steps.length; i++) {
        setStepIdx(i)
        log(`→ ${def.steps[i]}…`)
        await sleep(per)
        if (i === def.steps.length - 2) {
          out = await formRef.current()
          if (!out) throw new Error('Invalid input')
          out.logs.forEach((m) => log(`  · ${m}`))
        }
      }
      setStepIdx(def.steps.length)
      log(`✓ Completed in ${Date.now() - t0.current} ms`, 'ok')
      setResult(out!.result)
      addRun({ agent: def.key, input: out!.input, summary: out!.summary, durationMs: Date.now() - t0.current, success: true })
      toast.success(`${def.name} finished`, { description: out!.summary })
    } catch (e) {
      log(`✗ ${(e as Error).message}`, 'warn')
      addRun({ agent: def.key, input: 'invalid', summary: (e as Error).message, durationMs: Date.now() - t0.current, success: false })
      setStepIdx(-1)
    }
    setRunning(false)
  }

  const Form = FORMS[def.key]
  return (
    <div>
      <Link to="/dashboard/ai/agents" className="mb-4 flex items-center gap-1 text-sm font-semibold text-muted hover:text-fg"><ArrowLeft className="size-4" /> All agents</Link>
      <PageHeader eyebrow="AI agent" title={def.name} description={def.description} actions={<DemoBadge />} />
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Input" action={<def.icon className="size-5 text-gold-500" />} />
            <div className="p-5">
              {missing ? (
                <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 dark:bg-amber-500/10" role="status">
                  <p className="font-bold">Not enough data yet for this agent</p>
                  <p className="mt-1 text-sm text-muted">{missing.text}</p>
                  {missing.to && <Link to={missing.to}><Button size="sm" variant="outline" className="mt-3">{missing.label}</Button></Link>}
                </div>
              ) : <Form bind={(fn) => { formRef.current = fn }} />}
              <Button size="lg" variant="gold" className="mt-5" onClick={run} loading={running} disabled={!!missing}>{!running && <Play />} {running ? 'Running agent…' : 'Run Agent'}</Button>
            </div>
          </Card>
          <AnimatePresence>
            {result && (
              <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <Card>
                  <CardHeader title="Result" action={<Badge tone="green"><CheckCircle2 className="size-3" /> Success</Badge>} />
                  <div className="p-5">{result}</div>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <div className="space-y-6">
          <Card>
            <CardHeader title="Execution steps" />
            <ol className="space-y-3 p-5">
              {def.steps.map((s, i) => {
                const done = stepIdx > i
                const active = stepIdx === i && running
                return (
                  <li key={s} className="flex items-center gap-3 text-sm">
                    {done ? <CheckCircle2 className="size-5 text-teal-600" /> : active ? <Loader2 className="size-5 animate-spin text-gold-500" /> : <Circle className="size-5 text-muted/40" />}
                    <span className={cn(done ? 'font-semibold' : active ? 'font-bold' : 'text-muted')}>{s}</span>
                  </li>
                )
              })}
            </ol>
            <div className="px-5 pb-5"><Progress value={stepIdx < 0 ? 0 : (Math.min(stepIdx, def.steps.length) / def.steps.length) * 100} tone="teal" /></div>
          </Card>
          <Card className="overflow-hidden">
            <CardHeader title="Execution log" action={<Terminal className="size-4 text-muted" />} />
            <div className="h-56 overflow-y-auto bg-navy-950 p-4 font-mono text-[11.5px] leading-relaxed scrollbar-thin" aria-live="polite">
              {logs.length === 0 && <p className="text-white/40">Waiting for run…</p>}
              {logs.map((l, i) => <p key={i} className={l.level === 'ok' ? 'text-emerald-400' : l.level === 'warn' ? 'text-amber-400' : 'text-white/80'}><span className="text-white/30">[{String(l.t).padStart(4, '0')}ms]</span> {l.msg}</p>)}
            </div>
          </Card>
          <Card>
            <CardHeader title="Execution history" action={<History className="size-4 text-muted" />} />
            <ul>
              {history.length === 0 && <p className="p-5 text-sm text-muted">No runs yet.</p>}
              {history.map((r) => <li key={r.id} className="border-b border-line px-5 py-3 text-sm last:border-0"><div className="flex justify-between gap-2"><span className="truncate font-semibold">{r.summary}</span><Badge tone={r.success ? 'green' : 'red'}>{r.success ? 'OK' : 'Fail'}</Badge></div><p className="truncate text-xs text-muted">{r.input} · {r.durationMs} ms · {timeAgo(r.at)}</p></li>)}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  )
}

/** What each agent needs before it can run, so a fresh install explains itself instead of failing. */
function agentPrerequisite(key: string, st: ReturnType<typeof useStore.getState>, user: User): { text: string; to?: string; label?: string } | null {
  const active = st.properties.filter((p) => p.status === 'Active')
  const sc = managedAgentIds(st.users, user)
  const openLeads = st.leads.filter((l) => (sc === 'all' || sc.includes(l.agentId)) && l.stage !== 'Closed')
  const clients = clientBuyerIds(st, user)
  const buyers = st.users.filter((u) => u.role === 'buyer' && u.active && clients.has(u.id))
  const listingsMsg = { text: 'There are no active listings yet. A seller adds a property with a verified agent, then the administrator approves it.', to: user.role === 'seller' ? '/dashboard/listings/new' : user.role === 'admin' ? '/dashboard/approvals' : '/properties', label: user.role === 'seller' ? 'Add a property' : user.role === 'admin' ? 'Listing approvals' : 'Browse properties' }
  switch (key) {
    case 'search': return active.length ? null : listingsMsg
    case 'qualification':
    case 'followup':
      if (user.role !== 'agent' && user.role !== 'admin') return { text: 'This agent works on an agent’s CRM leads and is available to agents and administrators.' }
      return openLeads.length ? null : { text: 'There are no open leads yet. A lead is created automatically when a buyer contacts an agent, signs a buyer agreement or requests a viewing; agents can also add one manually.', to: '/dashboard/leads', label: 'Open Leads' }
    case 'appointment':
      if (!active.length) return listingsMsg
      return user.role === 'buyer' || buyers.length ? null : { text: 'You have no buyer clients yet. Once a buyer contacts you or signs an agreement, you can schedule viewings for them.' }
    case 'recommendation':
      if (!active.length) return listingsMsg
      if (user.role === 'seller') return { text: 'This agent ranks homes for a buyer. It is available to buyers, agents and administrators.' }
      return user.role === 'buyer' || buyers.length ? null : { text: 'You have no buyer clients yet. Recommendations are made for buyers you are working with.' }
    default: return null
  }
}

type Bind = (fn: () => Promise<{ input: string; summary: string; result: React.ReactNode; logs: string[] } | null>) => void

/* ---------------- agent forms ---------------- */
function SearchForm({ bind }: { bind: Bind }) {
  const props = useStore((s) => s.properties)
  const addHistory = useStore((s) => s.addSearchHistory)
  const [q, setQ] = useState('Find me a modern 3-bedroom house in Miami under $750,000 with a swimming pool and garage')
  bind(async () => {
    if (q.trim().length < 5) { toast.error('Describe what you are looking for'); return null }
    const pq = parseQuery(q)
    const res = scoreProperties(props.filter((p) => p.status === 'Active'), pq).slice(0, 6)
    const chips = describeParsed(pq)
    addHistory(q, 'ai', res.filter((r) => r.score >= 60).length)
    return {
      input: q, summary: `${chips.length} criteria · top match ${res[0]?.score ?? 0}%`, logs: chips.map((c) => `${c.label}: ${c.value}`),
      result: (
        <div>
          <div className="mb-4 flex flex-wrap gap-1.5">{chips.map((c, i) => <Badge key={i} tone="gold">{c.label}: {c.value}</Badge>)}</div>
          <div className="space-y-2">{res.map((r) => <Link key={r.property.id} to={`/property/${r.property.id}`} className="flex items-center gap-3 rounded-xl surface-2 p-2.5 transition hover:ring-2 hover:ring-gold-300"><SmartImage src={r.property.images[0]} alt="" className="h-12 w-16 rounded-lg" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{r.property.title}</p><p className="truncate text-xs text-muted">{r.reasons.slice(0, 2).join(' · ')}</p></div><span className="font-display text-xl font-semibold text-teal-600">{r.score}%</span></Link>)}</div>
        </div>
      ),
    }
  })
  return <Field label="Describe the property you want"><Textarea rows={3} value={q} onChange={(e) => setQ(e.target.value)} /></Field>
}

function QualificationForm({ bind }: { bind: Bind }) {
  const user = useCurrentUser()!
  const leads = useStore((s) => s.leads)
  const updateLead = useStore((s) => s.updateLead)
  const moveLead = useStore((s) => s.moveLead)
  const users = useStore((s) => s.users)
  const sc = managedAgentIds(users, user)
  const mine = leads.filter((l) => (sc === 'all' || sc.includes(l.agentId)) && l.stage !== 'Closed')
  const [id, setId] = useState(mine[0]?.id ?? '')
  const [engagement, setEngagement] = useState(5)
  bind(async () => {
    const l = mine.find((x) => x.id === id)
    if (!l) { toast.error('Select a lead'); return null }
    const r = scoreLead({ budget: l.budget, timeline: l.timeline, preApproved: l.preApproved, source: l.source, intent: l.intent, engagement, hasPhone: !!l.phone })
    const up = updateLead(l.id, { score: r.score, priority: r.priority })
    if (!up.ok) { toast.error(up.error); return null }
    // the pipeline only advances one stage at a time: Contacted → Qualified is the only automatic move
    const shouldMove = l.stage === 'Contacted' && r.stage === 'Qualified'
    if (shouldMove && !moveLead(l.id, 'Qualified').ok) { toast.error('Could not move the lead'); return null }
    const advice = l.stage === 'New Lead' ? (r.score >= 60 ? 'Contact this lead first; once contacted, a re-run will qualify them.' : 'Make first contact and gather more information.') : shouldMove ? '' : r.score < 60 && l.stage === 'Contacted' ? 'Keep nurturing; not yet qualified.' : ''
    return {
      input: l.name, summary: `${l.name}: ${r.score}/100 (${r.status})`, logs: [...r.factors.map((f) => `${f.label}: ${f.points}/${f.max}`), `CRM updated: score ${r.score}, priority ${r.priority}${shouldMove ? ', stage → Qualified' : ''}`],
      result: (
        <div className="grid gap-5 sm:grid-cols-[180px_1fr]">
          <div className="text-center"><p className="font-display text-6xl font-semibold">{r.score}</p><p className="text-sm text-muted">out of 100</p><Badge tone={r.score >= 60 ? 'green' : r.score >= 40 ? 'amber' : 'red'} className="mt-2">{r.status}</Badge></div>
          <div className="space-y-2.5">{r.factors.map((f) => <div key={f.label}><div className="flex justify-between text-xs"><span>{f.label}</span><b>{f.points}/{f.max}</b></div><Progress value={(f.points / f.max) * 100} className="mt-1 h-1.5" tone="teal" /></div>)}<p className="pt-2 text-sm">CRM record updated: priority <b>{r.priority}</b>{shouldMove ? <>, moved to <b>Qualified</b></> : null}. {advice} <Link to={`/dashboard/leads/${l.id}`} className="font-semibold underline">Open lead</Link></p></div>
        </div>
      ),
    }
  })
  const l = mine.find((x) => x.id === id)
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Lead"><Select value={id} onChange={(e) => setId(e.target.value)}>{mine.map((x) => <option key={x.id} value={x.id}>{x.name} · {x.stage}</option>)}</Select></Field>
      <Field label={`Engagement level: ${engagement}/10`}><input type="range" min={0} max={10} value={engagement} onChange={(e) => setEngagement(+e.target.value)} className="w-full accent-[#b98c3c]" aria-label="Engagement" /></Field>
      {l && <div className="rounded-xl surface-2 p-3 text-sm sm:col-span-2">{l.intent} · {l.intent === 'Rent' ? `${formatUSD(l.budget)}/mo` : formatUSD(l.budget)} · {l.timeline} · {l.preApproved ? 'Pre-approved' : 'Not pre-approved'} · Source: {l.source}</div>}
    </div>
  )
}

function ValuationForm({ bind }: { bind: Bind }) {
  const [v, setV] = useState({ city: 'Miami', category: 'House' as PropertyCategory, sqft: 2450, beds: 3, baths: 3, yearBuilt: 2019, amenities: ['Swimming Pool', 'Garage', 'Smart Home'] })
  bind(async () => {
    if (v.sqft < 200) { toast.error('Enter a realistic living area'); return null }
    const r = estimateValue(v)
    return {
      input: `${v.sqft} sq ft ${v.category}, ${v.city}`, summary: `Estimate ${formatUSD(r.value)}`, logs: r.lines.map((l) => `${l.label}: ${l.impact >= 0 ? '+' : ''}${formatUSD(l.impact)}`),
      result: <ValuationResultView r={r} />,
    }
  })
  return <ValuationInputs v={v} setV={setV} />
}

export function ValuationInputs({ v, setV }: { v: { city: string; category: PropertyCategory; sqft: number; beds: number; baths: number; yearBuilt: number; amenities: string[] }; setV: (x: typeof v) => void }) {
  const AM = ['Swimming Pool', 'Garage', 'Waterfront', 'Ocean View', 'City View', 'Smart Home', 'Solar Panels', 'Gym', 'Doorman', 'Wine Cellar', 'Gated Community', 'Fireplace']
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <Field label="Location (metro)"><Select value={v.city} onChange={(e) => setV({ ...v, city: e.target.value })}>{Object.keys(METRO_PPSF).map((c) => <option key={c}>{c}</option>)}</Select></Field>
      <Field label="Property type"><Select value={v.category} onChange={(e) => setV({ ...v, category: e.target.value as PropertyCategory })}>{['House', 'Condo', 'Townhouse', 'Apartment', 'Villa', 'Loft'].map((c) => <option key={c}>{c}</option>)}</Select></Field>
      <Field label="Living area (sq ft)"><Input type="number" value={v.sqft} onChange={(e) => setV({ ...v, sqft: +e.target.value })} /></Field>
      <Field label="Bedrooms"><Input type="number" min={0} value={v.beds} onChange={(e) => setV({ ...v, beds: +e.target.value })} /></Field>
      <Field label="Bathrooms"><Input type="number" min={1} step={0.5} value={v.baths} onChange={(e) => setV({ ...v, baths: +e.target.value })} /></Field>
      <Field label="Year built"><Input type="number" value={v.yearBuilt} onChange={(e) => setV({ ...v, yearBuilt: +e.target.value })} /></Field>
      <div className="sm:col-span-3"><p className="mb-2 text-[13px] font-semibold">Amenities</p><div className="flex flex-wrap gap-1.5">{AM.map((a) => { const on = v.amenities.includes(a); return <button key={a} type="button" aria-pressed={on} onClick={() => setV({ ...v, amenities: on ? v.amenities.filter((x) => x !== a) : [...v.amenities, a] })} className={cn('rounded-full border px-3 py-1 text-xs font-semibold transition', on ? 'border-gold-400 bg-gold-400 text-navy-950' : 'border-line')}>{a}</button> })}</div></div>
    </div>
  )
}

export function ValuationResultView({ r }: { r: ReturnType<typeof estimateValue> }) {
  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl bg-navy-900 p-5 text-white sm:col-span-1 dark:bg-white/5"><p className="text-xs text-white/60">Estimated value</p><p className="font-display text-3xl font-semibold text-gold-300">{formatUSD(r.value)}</p><p className="mt-1 text-xs text-white/60">Confidence {r.confidence}%</p></div>
        <div className="rounded-2xl surface-2 p-5"><p className="text-xs text-muted">Indicative range</p><p className="text-lg font-bold">{formatUSD(r.low)} – {formatUSD(r.high)}</p></div>
        <div className="rounded-2xl surface-2 p-5"><p className="text-xs text-muted">Price per sq ft</p><p className="text-lg font-bold">${r.ppsf}</p><p className="text-xs text-muted">metro benchmark ${r.basePpsf}</p></div>
      </div>
      <p className="mt-5 mb-2 text-sm font-bold">Valuation breakdown</p>
      <div className="space-y-2">{r.lines.map((l) => <div key={l.label} className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2 text-sm"><div><p className="font-semibold">{l.label}</p><p className="text-xs text-muted">{l.note}</p></div><span className={cn('font-bold whitespace-nowrap', l.impact >= 0 ? 'text-teal-600' : 'text-red-600')}>{l.impact >= 0 ? '+' : '−'}{formatUSD(Math.abs(l.impact))}</span></div>)}</div>
      <p className="mt-4 text-xs text-muted">Illustrative estimate from a deterministic demo formula. It is not an appraisal, a broker price opinion, or a trained ML prediction.</p>
    </div>
  )
}

function AppointmentForm({ bind }: { bind: Bind }) {
  const user = useCurrentUser()!
  const props = useStore((s) => s.properties)
  const users = useStore((s) => s.users)
  const { appointments: appts, managedProperties } = useScoped()
  const db = useDb()
  const { request, isTaken, resched, setStatus } = { request: useStore((s) => s.requestAppointment), isTaken: useStore((s) => s.isSlotTaken), resched: useStore((s) => s.rescheduleAppointment), setStatus: useStore((s) => s.setAppointmentStatus) }
  const clients = clientBuyerIds(db, user)
  const buyers = users.filter((u) => u.active && (user.role === 'buyer' ? u.id === user.id : clients.has(u.id)))
  const bookable = (user.role === 'buyer' ? props : managedProperties).filter((p) => p.status === 'Active')
  const [action, setAction] = useState<'create' | 'reschedule' | 'cancel'>('create')
  const [pid, setPid] = useState('')
  const [buyer, setBuyer] = useState(user.role === 'buyer' ? user.id : buyers[0]?.id ?? '')
  const [date, setDate] = useState(isoDate(addDays(2)))
  const minDate = isoDate(addDays(1))
  const [time, setTime] = useState('10:00')
  const mineAppts = appts.filter((a) => ['Requested', 'Confirmed', 'Rescheduled'].includes(a.status))
  const [aid, setAid] = useState(mineAppts[0]?.id ?? '')
  const findSlot = (agentId: string, ignore?: string) => {
    const logs: string[] = []
    for (let d = 0; d < 14; d++) {
      const day = isoDate(addDays(d, new Date(date + 'T12:00')))
      if (new Date(day + 'T12:00').getDay() === 0) { logs.push(`${formatDate(day)}: Sunday, skipped`); continue }
      const order = d === 0 ? [time, ...TIME_SLOTS.filter((t) => t !== time)] : TIME_SLOTS
      for (const t of order) {
        if (!isTaken(agentId, day, t, ignore)) { logs.push(`Free slot found: ${formatDate(day)} ${formatTime(t)}`); return { day, t, logs } }
        logs.push(`${formatDate(day)} ${formatTime(t)}: busy`)
      }
    }
    return null
  }
  bind(async () => {
    if (action === 'create') {
      const p = bookable.find((x) => x.id === pid) ?? bookable[0]
      if (!p || !buyer) { toast.error('Select property and buyer'); return null }
      const slot = findSlot(p.agentId)
      if (!slot) { toast.error('No availability in the next 14 days'); return null }
      if (date < minDate) { toast.error('Choose a date from tomorrow onwards'); return null }
      const r = request({ propertyId: p.id, buyerId: buyer, agentId: p.agentId, date: slot.day, time: slot.t, note: 'Booked by Appointment Agent' })
      if (!r.ok) { toast.error(r.error); return null }
      const moved = slot.day !== date || slot.t !== time
      return { input: `Book ${p.title}`, summary: `Booked ${formatDate(slot.day)} ${formatTime(slot.t)}`, logs: slot.logs.slice(-4), result: <p className="text-sm">Viewing created at <b>{p.title}</b> on <b>{formatDate(slot.day)} at {formatTime(slot.t)}</b> with {users.find((u) => u.id === p.agentId)?.name}. {moved && <Badge tone="amber">Requested slot was busy; nearest free slot used</Badge>} The other side was notified. <Link to="/dashboard/appointments" className="font-semibold underline">View appointments</Link></p> }
    }
    const a = appts.find((x) => x.id === aid)
    if (!a) { toast.error('Select an appointment'); return null }
    if (action === 'cancel') {
      const c = setStatus(a.id, 'Cancelled')
      if (!c.ok) { toast.error(c.error); return null }
      return { input: `Cancel ${a.id}`, summary: 'Appointment cancelled', logs: ['Slot released', 'Parties notified'], result: <p className="text-sm">Appointment on {formatDate(a.date)} at {formatTime(a.time)} cancelled; the time slot is free again.</p> }
    }
    const slot = findSlot(a.agentId, a.id)
    if (!slot) { toast.error('No availability'); return null }
    const r = resched(a.id, slot.day, slot.t)
    if (!r.ok) { toast.error(r.error); return null }
    return { input: `Reschedule ${a.id}`, summary: `Moved to ${formatDate(slot.day)} ${formatTime(slot.t)}`, logs: slot.logs.slice(-4), result: <p className="text-sm">Rescheduled to <b>{formatDate(slot.day)} at {formatTime(slot.t)}</b>. Other party notified.</p> }
  })
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Action"><Select value={action} onChange={(e) => setAction(e.target.value as typeof action)}><option value="create">Create appointment</option><option value="reschedule">Reschedule appointment</option><option value="cancel">Cancel appointment</option></Select></Field>
      {action === 'create' ? (
        <>
          <Field label="Property"><Select value={pid} onChange={(e) => setPid(e.target.value)}>{bookable.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</Select></Field>
          <Field label="Buyer"><Select value={buyer} onChange={(e) => setBuyer(e.target.value)} disabled={user.role === 'buyer'}>{buyers.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
          <div className="grid grid-cols-2 gap-2"><Field label="Preferred date"><Input type="date" min={minDate} value={date} onChange={(e) => setDate(e.target.value)} /></Field><Field label="Preferred time"><Select value={time} onChange={(e) => setTime(e.target.value)}>{TIME_SLOTS.map((t) => <option key={t} value={t}>{formatTime(t)}</option>)}</Select></Field></div>
        </>
      ) : (
        <>
          <Field label="Appointment" className="sm:col-span-1"><Select value={aid} onChange={(e) => setAid(e.target.value)}>{mineAppts.map((a) => <option key={a.id} value={a.id}>{props.find((p) => p.id === a.propertyId)?.title} · {formatDate(a.date)} {formatTime(a.time)}</option>)}</Select></Field>
          {action === 'reschedule' && <div className="grid grid-cols-2 gap-2 sm:col-span-2"><Field label="Earliest new date"><Input type="date" min={minDate} value={date} onChange={(e) => setDate(e.target.value)} /></Field><Field label="Preferred time"><Select value={time} onChange={(e) => setTime(e.target.value)}>{TIME_SLOTS.map((t) => <option key={t} value={t}>{formatTime(t)}</option>)}</Select></Field></div>}
        </>
      )}
    </div>
  )
}

function FollowUpForm({ bind }: { bind: Bind }) {
  const user = useCurrentUser()!
  const leads = useStore((s) => s.leads)
  const props = useStore((s) => s.properties)
  const add = useStore((s) => s.addFollowUp)
  const addComm = useStore((s) => s.addCommunication)
  const users = useStore((s) => s.users)
  const sc = managedAgentIds(users, user)
  const mine = leads.filter((l) => (sc === 'all' || sc.includes(l.agentId)) && l.stage !== 'Closed')
  const [id, setId] = useState(mine[0]?.id ?? '')
  const [channel, setChannel] = useState<'Email' | 'SMS' | 'Call'>('Email')
  const [tone, setTone] = useState<'Friendly' | 'Professional' | 'Urgent'>('Friendly')
  bind(async () => {
    const l = mine.find((x) => x.id === id)
    if (!l) { toast.error('Select a lead'); return null }
    const p = props.find((x) => x.id === l.propertyId)
    const first = l.name.split(' ')[0]
    const open = tone === 'Professional' ? `Dear ${first},` : `Hi ${first},`
    const body: Record<string, string> = {
      'New Lead': `thanks for reaching out about ${p ? p.title : `homes in ${l.preferredCity}`}. I'd love to learn more about what you're looking for. Do you have 15 minutes this week for a quick call?`,
      Contacted: `following up on our conversation. ${l.preApproved ? 'Since you\'re pre-approved, ' : 'Once you have a pre-approval letter, '}I can send a curated list of ${l.preferredCity} properties within your ${formatUSD(l.budget)} budget.`,
      Qualified: `I've shortlisted a few ${l.preferredCity} homes that match your criteria${p ? `, including ${p.title}` : ''}. Would you like to schedule viewings this weekend?`,
      'Property Viewing': `it was great touring ${p ? p.title : 'the property'} with you. What did you think? I can pull comparable sales to help you decide on an offer.`,
      Offer: `quick update on your offer${p ? ` for ${p.title}` : ''}: I'm in touch with the listing side and expect a response soon.`,
      Negotiation: `the seller has responded. Let's review the counter-offer together today so we can respond before other buyers move.`,
    }
    const close = tone === 'Urgent' ? 'Please reply at your earliest convenience; timing matters here.' : tone === 'Professional' ? 'Kind regards,' : 'Talk soon!'
    const msg = `${open} ${body[l.stage] ?? body['New Lead']}\n\n${close}\n${user.name}${user.title ? `, ${user.title}` : ''}`
    const daysOut = tone === 'Urgent' ? 0 : l.priority === 'High' ? 1 : l.priority === 'Medium' ? 2 : 4
    const due = isoDate(addDays(daysOut))
    const fr = add({ leadId: l.id, agentId: l.agentId, title: `${channel} ${first}: ${l.stage} follow-up`, channel, dueDate: due, dueTime: '10:00', createdBy: 'Follow-Up Agent', message: msg })
    if (!fr.ok) { toast.error(fr.error); return null }
    const isNew = fr.message !== 'Existing reminder updated'
    if (isNew) addComm(l.id, channel === 'Call' ? 'Call' : channel, `Follow-Up Agent drafted a ${tone.toLowerCase()} ${channel.toLowerCase()} (scheduled ${formatDate(due)})`)
    return {
      input: `${l.name} · ${channel} · ${tone}`, summary: isNew ? `Reminder saved for ${formatDate(due)}` : `Reminder updated for ${formatDate(due)}`, logs: [`Strategy for stage "${l.stage}"`, `Priority ${l.priority} → send in ${daysOut} day(s)`, isNew ? 'Reminder saved to CRM' : 'Existing open reminder updated (no duplicate created)'],
      result: <div><pre className="rounded-xl surface-2 p-4 font-sans text-sm whitespace-pre-wrap">{msg}</pre><div className="mt-3 flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => { void navigator.clipboard.writeText(msg); toast.success('Copied') }}>Copy message</Button><Link to="/dashboard/follow-ups"><Button size="sm">View follow-ups</Button></Link></div><p className="mt-2 text-xs text-muted">Template-based generation (demo). Nothing is actually sent.</p></div>,
    }
  })
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <Field label="Lead"><Select value={id} onChange={(e) => setId(e.target.value)}>{mine.map((l) => <option key={l.id} value={l.id}>{l.name} · {l.stage}</option>)}</Select></Field>
      <Field label="Channel"><Select value={channel} onChange={(e) => setChannel(e.target.value as typeof channel)}><option>Email</option><option>SMS</option><option>Call</option></Select></Field>
      <Field label="Tone"><Select value={tone} onChange={(e) => setTone(e.target.value as typeof tone)}><option>Friendly</option><option>Professional</option><option>Urgent</option></Select></Field>
    </div>
  )
}

function DocumentForm({ bind }: { bind: Bind }) {
  const docs = useScoped().documents.filter((d) => d.textContent)
  const [src, setSrc] = useState<'stored' | 'paste'>(docs.length ? 'stored' : 'paste')
  const [id, setId] = useState(docs[0]?.id ?? '')
  const [text, setText] = useState('LEASE AGREEMENT (DEMO)\nProperty Address: 420 W 23rd Street, Apt 5C, New York, NY 10011\nOwner: Robert Hayes\nTenant: Ashley Martinez\nMonthly Rent: $4,850\nDeposit: $4,850')
  bind(async () => {
    const content = src === 'stored' ? docs.find((d) => d.id === id)?.textContent : text
    const name = src === 'stored' ? docs.find((d) => d.id === id)?.name ?? '' : 'Pasted text'
    if (!content || content.trim().length < 20) { toast.error('Provide document text'); return null }
    const cat = src === 'stored' ? docs.find((d) => d.id === id)!.category : guessCategory(content)
    const fields = extractFields(content)
    const check = missingFields(content, cat)
    const missing = check.filter((c) => !c.present)
    return {
      input: name, summary: `${fields.length} fields · ${missing.length} missing`, logs: [`Classified as ${cat}`, ...fields.slice(0, 4).map((f) => `${f.label} = ${f.value}`)],
      result: (
        <div className="space-y-4">
          <p className="rounded-xl bg-navy-900 p-4 text-sm text-white dark:bg-white/5">{summarize(content, cat)}</p>
          <div className="grid gap-2 sm:grid-cols-2">{fields.map((f) => <div key={f.label} className="rounded-lg surface-2 px-3 py-2"><p className="text-[11px] font-bold text-muted uppercase">{f.label}</p><p className="text-sm font-semibold">{f.value}</p></div>)}</div>
          <div><p className="mb-1 text-sm font-bold">Checklist for {cat}</p><div className="flex flex-wrap gap-1.5">{check.map((c) => <Badge key={c.field} tone={c.present ? 'green' : 'red'}>{c.present ? '✓' : '✗'} {c.field}</Badge>)}</div></div>
        </div>
      ),
    }
  })
  return (
    <div className="space-y-4">
      <Field label="Source"><Select value={src} onChange={(e) => setSrc(e.target.value as typeof src)}><option value="stored">Stored text document</option><option value="paste">Paste text</option></Select></Field>
      {src === 'stored' ? <Field label="Document"><Select value={id} onChange={(e) => setId(e.target.value)}>{docs.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select></Field> : <Field label="Document text"><Textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} /></Field>}
    </div>
  )
}

function RecommendationForm({ bind }: { bind: Bind }) {
  const users = useStore((s) => s.users)
  const props = useStore((s) => s.properties)
  const saved = useStore((s) => s.saved)
  const prefs = useStore((s) => s.preferences)
  const share = useStore((s) => s.shareRecommendations)
  const user = useCurrentUser()!
  const clients = clientBuyerIds(useDb(), user)
  const buyers = users.filter((u) => (user.role === 'buyer' ? u.id === user.id : clients.has(u.id)))
  const [bid, setBid] = useState(buyers[0]?.id ?? '')
  const [budget, setBudget] = useState(prefs[buyers[0]?.id]?.budget ?? 800000)
  const [city, setCity] = useState(prefs[buyers[0]?.id]?.city ?? 'Any')
  bind(async () => {
    const b = buyers.find((x) => x.id === bid)
    if (!b) { toast.error('Select a buyer'); return null }
    const base = prefs[b.id] ?? { budget, city, category: 'Any', beds: 2, baths: 1, amenities: [], listingType: 'sale' as const }
    const r = recommend(props.filter((p) => p.status === 'Active'), { ...base, budget, city }, saved[b.id] ?? []).slice(0, 5)
    const sent = b.id !== user.id && r[0] ? share(b.id, `${r.length} recommended homes`, `Top pick: ${r[0].property.title} (${r[0].match}% match).`).ok : false
    return {
      input: `${b.name} · ${city} · ${formatUSD(budget)}`, summary: `Top match ${r[0]?.match ?? 0}%`, logs: [`Saved properties used: ${(saved[b.id] ?? []).length}`, ...r.slice(0, 3).map((x) => `${x.property.title}: ${x.match}%`), ...(sent ? ['Recommendations shared with the buyer'] : [])],
      result: <div className="space-y-2">{r.map((x) => <Link key={x.property.id} to={`/property/${x.property.id}`} className="flex items-center gap-3 rounded-xl surface-2 p-2.5 hover:ring-2 hover:ring-gold-300"><SmartImage src={x.property.images[0]} alt="" className="h-12 w-16 rounded-lg" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{x.property.title}</p><p className="truncate text-xs text-muted">{priceLabel(x.property.price, x.property.listingType)} · {x.reasons[0]}</p></div><span className="font-display text-xl font-semibold text-teal-600">{x.match}%</span></Link>)}</div>,
    }
  })
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <Field label="Buyer"><Select value={bid} onChange={(e) => { setBid(e.target.value); const p = prefs[e.target.value]; if (p) { setBudget(p.budget); setCity(p.city) } }}>{buyers.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
      <Field label="Budget (USD)"><Input type="number" step={25000} value={budget} onChange={(e) => setBudget(+e.target.value)} /></Field>
      <Field label="City"><Select value={city} onChange={(e) => setCity(e.target.value)}><option>Any</option>{Object.keys(METRO_PPSF).map((c) => <option key={c}>{c}</option>)}</Select></Field>
    </div>
  )
}

function BrokerForm({ bind }: { bind: Bind }) {
  const user = useCurrentUser()!
  const leads = useStore((s) => s.leads)
  const add = useStore((s) => s.addFollowUp)
  const users = useStore((s) => s.users)
  const [scope, setScope] = useState<'mine' | 'all'>(user.role === 'admin' || user.isBroker ? 'all' : 'mine')
  const [createTasks, setCreateTasks] = useState(true)
  const sc = managedAgentIds(users, user)
  const data = useMemo(() => (scope === 'all' ? leads.filter((l) => sc === 'all' || sc.includes(l.agentId)) : leads.filter((l) => l.agentId === user.id)), [leads, scope, user.id, sc])
  bind(async () => {
    const a = analyzePipeline(data)
    let created = 0
    if (createTasks) a.hot.slice(0, 3).forEach((l) => { const r = add({ leadId: l.id, agentId: l.agentId, title: `Priority: ${l.name} (${l.stage})`, channel: 'Call', dueDate: isoDate(new Date()), dueTime: '11:00', createdBy: 'Follow-Up Agent' }); if (r.ok && r.message !== 'Existing reminder updated') created++ })
    return {
      input: `${data.length} leads (${scope})`, summary: `${a.open} open · ${a.stale.length} stale · conv ${a.conv}%`, logs: [...Object.entries(a.byStage).map(([k, v]) => `${k}: ${v}`), createTasks ? `${created} new priority task(s); ${Math.min(3, a.hot.length) - created} already existed` : 'No tasks created'],
      result: (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-4">{[['Open leads', a.open], ['Pipeline value', formatUSD(a.pipelineValue)], ['Stale (>5 days)', a.stale.length], ['Conversion', `${a.conv}%`]].map(([k, v]) => <div key={k as string} className="rounded-xl surface-2 p-3"><p className="text-xs text-muted">{k}</p><p className="font-display text-xl font-semibold">{v}</p></div>)}</div>
          <div><p className="mb-2 text-sm font-bold">Lead priorities</p><ol className="space-y-1.5">{a.hot.map((l, i) => <li key={l.id} className="flex items-center gap-3 text-sm"><span className="grid size-6 place-items-center rounded-full bg-navy-900 text-[11px] font-bold text-gold-300">{i + 1}</span><Link to={`/dashboard/leads/${l.id}`} className="flex-1 font-semibold hover:underline">{l.name}</Link><Badge>{l.stage}</Badge><b>{l.score}</b></li>)}</ol></div>
          <div><p className="mb-2 text-sm font-bold">Suggested actions</p><ul className="space-y-1.5 text-sm">{a.actions.map((x, i) => <li key={i} className="rounded-lg surface-2 px-3 py-2">{x}</li>)}</ul></div>
        </div>
      ),
    }
  })
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Scope"><Select value={scope} onChange={(e) => setScope(e.target.value as typeof scope)}><option value="mine">My leads ({leads.filter((l) => l.agentId === user.id).length})</option>{(user.isBroker || user.role === 'admin') && <option value="all">{user.role === 'admin' ? 'All platform leads' : 'My whole team'} ({leads.filter((l) => sc === 'all' || sc.includes(l.agentId)).length})</option>}</Select></Field>
      <label className="mt-7 flex items-center gap-2 text-sm"><input type="checkbox" checked={createTasks} onChange={(e) => setCreateTasks(e.target.checked)} className="size-4 accent-[#b98c3c]" /> Create follow-up tasks for top 3 leads</label>
    </div>
  )
}

const FORMS: Record<AgentKey, (p: { bind: Bind }) => React.ReactElement> = {
  search: SearchForm, qualification: QualificationForm, valuation: ValuationForm, appointment: AppointmentForm, followup: FollowUpForm, document: DocumentForm, recommendation: RecommendationForm, broker: BrokerForm,
}

export const AgentIcon = Cpu
