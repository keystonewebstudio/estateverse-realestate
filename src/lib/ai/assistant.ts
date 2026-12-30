import type {
  Appointment, BuyerAgreement, Deal, DocRecord, FollowUp, Lead, Lease, MaintenanceRequest, Offer, OpenHouse, Property, PropertyCategory, RentPayment, User,
} from '@/types'
import { formatDate, formatSqft, formatTime, formatUSD, isoDate, priceLabel } from '@/lib/utils'
import { mortgage, affordability } from '@/lib/calculators'
import { describeParsed, parseQuery, scoreProperties } from './search'
import { estimateValue, METRO_PPSF } from './valuation'
import { recommend } from './recommend'
import { KB, type KBEntry } from './knowledge'
import { has, normalize, overlap, referenceIndex, STOP, type Normalized } from './nlu'

// assistant: clean the question, find the intent, then answer from app data, formulas or the knowledge base
// no outside AI model is used

export type AgentName = 'Property Search Agent' | 'Lead Qualification Agent' | 'Property Valuation Agent' | 'Appointment Agent' | 'Follow-Up Agent' | 'Document Agent' | 'Recommendation Agent' | 'Broker Agent' | 'Knowledge Base' | 'Calculator'
export interface AssistantReply { text: string; propertyIds?: string[]; links?: { label: string; to: string }[]; agent?: AgentName }

export interface AssistantContext {
  user: User | null
  users: User[]
  properties: Property[] // everything the user may see
  offers: Offer[]
  appointments: Appointment[]
  deals: Deal[]
  leads: Lead[]
  followUps: FollowUp[]
  agreements: BuyerAgreement[]
  leases: Lease[]
  rentPayments: RentPayment[]
  maintenance: MaintenanceRequest[]
  documents: DocRecord[]
  openHouses?: OpenHouse[]
  saved: string[]
  preferences?: { budget: number; city: string; category: string; beds: number; baths: number; amenities: string[]; listingType: 'sale' | 'rent' }
  lastPropertyIds: string[]
}

const onMarket = (c: AssistantContext) => c.properties.filter((p) => p.status === 'Active')
const line = (p: Property) => `**${p.title}**: ${priceLabel(p.price, p.listingType)} · ${p.beds} bd / ${p.baths} ba · ${formatSqft(p.sqft)} · ${p.city}, ${p.state}`
const fmtList = (ps: Property[], max = 5) => ps.slice(0, max).map((p) => `• ${line(p)}`).join('\n')
const money = (raw: string) => {
  const m = raw.replace(/,/g, '').match(/\$?\s*(\d+(?:\.\d+)?)\s*(million|mil|m|k|thousand)?\b/i)
  if (!m) return null
  let n = parseFloat(m[1])
  const s = (m[2] ?? '').toLowerCase()
  if (s.startsWith('m')) n *= 1_000_000
  else if (s.startsWith('k') || s.startsWith('t')) n *= 1000
  return n
}

// property name matching
const GENERIC = new Set(['bedroom', 'bedrooms', 'bath', 'bathroom', 'pool', 'garage', 'downtown', 'loft', 'villa', 'apartment', 'apartments', 'estate', 'townhome', 'townhouse', 'penthouse', 'studio', 'one', 'two', 'three', 'four', 'five', 'lake', 'park', 'city', 'beach', 'ocean', 'garden', 'smart', 'cozy', 'family', 'starter', 'luxury', 'heights', 'east', 'west', 'north', 'south', 'upper', 'lower', 'brick', 'exposed', 'contemporary', 'craftsman', 'colonial', 'ranch', 'cottage', 'retreat', 'suite', 'flat', 'rent', 'sale', 'for', 'bay', 'hills', 'high', 'rise', 'with', 'the', 'and', 'home', 'house', 'residence', 'modern', 'family', 'luxury', 'condo', 'apartment', 'rental', 'unit', 'apt', 'street', 'avenue', 'drive', 'road', 'blvd', 'view', 'new', 'classic'])
function findNamedProperties(raw: string, props: Property[]): Property[] {
  const t = ' ' + raw.toLowerCase().replace(/[^a-z0-9\s]/g, ' ') + ' '
  const cityWords = new Set(props.flatMap((p) => p.city.toLowerCase().split(/\s+/)))
  const scored = props.map((p) => {
    const words = [...new Set((p.title + ' ' + p.address.split(',')[0]).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !GENERIC.has(w) && !cityWords.has(w) && !/^\d+$/.test(w)))]
    const hits = words.filter((w) => t.includes(` ${w} `))
    const exact = t.includes(` ${p.title.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim()} `)
    const numHit = /\d{3,}/.test(p.address) && t.includes(` ${p.address.match(/\d{3,}/)![0]} `)
    return { p, score: (exact ? 10 : 0) + hits.length + (numHit ? 2 : 0), hits }
  })
  const best = scored.filter((s) => s.score >= 2 || (s.score === 1 && s.hits[0]?.length >= 6 && scored.filter((o) => o.hits.includes(s.hits[0])).length === 1)).sort((a, b) => b.score - a.score)
  if (!best.length) return []
  return best.filter((b) => b.score === best[0].score).map((b) => b.p)
}

function referenced(n: Normalized, raw: string, c: AssistantContext): Property[] {
  const named = findNamedProperties(raw, c.properties)
  if (named.length) return named
  const ref = referenceIndex(n)
  const last = c.lastPropertyIds.map((id) => c.properties.find((p) => p.id === id)).filter(Boolean) as Property[]
  if (ref === null || !last.length) return []
  if (ref === 'all') return last
  return [ref === -1 ? last[last.length - 1] : last[ref] ?? last[0]]
}

// specific answers
function propertyFact(n: Normalized, p: Property, c: AssistantContext): string | null {
  const agent = c.users.find((u) => u.id === p.agentId)
  const facts: [string[], () => string][] = [
    [['hoa', 'association'], () => (p.hoaFee ? `${p.title} has an HOA fee of **${formatUSD(p.hoaFee)}/month**.` : `${p.title} has **no HOA fee** listed.`)],
    [['property tax', 'taxes', 'tax'], () => (p.propertyTax ? `Estimated property tax for ${p.title} is **${formatUSD(p.propertyTax)}/year** (about ${formatUSD(p.propertyTax / 12)}/month).` : `${p.title} is a rental; property tax is paid by the owner.`)],
    [['bedroom', 'how many rooms', 'rooms'], () => `${p.title} has **${p.beds} bedroom${p.beds === 1 ? '' : 's'}** and **${p.baths} bathroom${p.baths === 1 ? '' : 's'}**.`],
    [['bathroom'], () => `${p.title} has **${p.baths} bathroom${p.baths === 1 ? '' : 's'}**.`],
    [['sqft', 'size', 'big', 'area', 'square'], () => `${p.title} has **${formatSqft(p.sqft)}** of living area${p.lotSqft ? ` on a ${formatSqft(p.lotSqft)} lot` : ''} (about $${Math.round(p.price / p.sqft)}/sq ft).`],
    [['year', 'built', 'old', 'age'], () => `${p.title} was **built in ${p.yearBuilt}**${p.yearBuilt < 1978 ? ', so the federal lead-based paint disclosure applies' : ''}.`],
    [['lead', 'lead paint'], () => (p.yearBuilt < 1978 ? `Built ${p.yearBuilt}. Lead-paint disclosure: ${p.leadPaint ? (p.leadPaint.status === 'known' ? `known lead-based paint (${p.leadPaint.notes})` : 'no known lead-based paint') : 'not yet completed by the seller'}.` : `${p.title} was built in ${p.yearBuilt}, after 1978, so the lead-paint disclosure rule doesn't apply.`)],
    [['swimming_pool'], () => (p.amenities.includes('Swimming Pool') ? `Yes, ${p.title} has a **swimming pool**.` : `No, ${p.title} doesn't list a pool.`)],
    [['garage'], () => (p.garage ? `Yes, ${p.title} has a **${p.garage}-car garage**.` : `${p.title} doesn't have a garage.`)],
    [['pet', 'pet friendly'], () => (p.amenities.includes('Pet Friendly') ? `${p.title} is listed as **pet friendly**.` : `${p.title} isn't marked pet friendly; ask the agent about the pet policy.`)],
    [['where', 'address', 'location', 'located'], () => `${p.title} is at **${p.address}, ${p.city}, ${p.state} ${p.zip}**.`],
    [['agent', 'contact', 'who is selling', 'phone'], () => (agent ? `The listing agent is **${agent.name}** (${agent.phone}, ${agent.email}). Use "Contact agent" on the listing to message them.` : 'No agent is assigned.')],
    [['available', 'move in', 'when'], () => `${p.title} is available from **${formatDate(p.availableFrom)}**. Status: ${p.status}.`],
    [['amenity', 'amenities', 'features', 'have'], () => `${p.title} features: ${p.amenities.join(', ') || 'no amenities listed'}.`],
    [['price', 'how much', 'cheap', 'expensive'], () => `${p.title} is listed at **${priceLabel(p.price, p.listingType)}** (${p.status}).${p.priceHistory && p.priceHistory.length > 1 ? ` Price history: ${p.priceHistory.map((h) => formatUSD(h.price)).join(' → ')}.` : ''}`],
  ]
  for (const [keys, ans] of facts) if (has(n, ...keys)) return ans()
  return null
}

function summarize(p: Property, c: AssistantContext) {
  const agent = c.users.find((u) => u.id === p.agentId)
  return `**${p.title}** · ${p.address}, ${p.city}, ${p.state} ${p.zip}
${priceLabel(p.price, p.listingType)} · ${p.category} · ${p.beds} bd / ${p.baths} ba · ${formatSqft(p.sqft)}${p.lotSqft ? ` · lot ${formatSqft(p.lotSqft)}` : ''} · built ${p.yearBuilt}${p.garage ? ` · ${p.garage}-car garage` : ''}
Highlights: ${p.amenities.slice(0, 6).join(', ') || 'none listed'}.${p.hoaFee ? ` HOA ${formatUSD(p.hoaFee)}/mo.` : ''}${p.propertyTax ? ` Property tax about ${formatUSD(p.propertyTax)}/yr.` : ''}
Status: **${p.status}** · listing agent ${agent?.name ?? '—'} · about $${Math.round(p.price / p.sqft)}/sq ft.`
}

function compare(ps: Property[]): AssistantReply {
  const rows = ps.map((p) => `• ${line(p)} · $${Math.round(p.price / p.sqft)}/sq ft · built ${p.yearBuilt}`).join('\n')
  const value = [...ps].sort((a, b) => a.price / a.sqft - b.price / b.sqft)[0]
  const space = [...ps].sort((a, b) => b.sqft - a.sqft)[0]
  const newest = [...ps].sort((a, b) => b.yearBuilt - a.yearBuilt)[0]
  return { agent: 'Property Search Agent', text: `**Side-by-side**\n${rows}\n\n• **Best value per sq ft:** ${value.title}\n• **Most space:** ${space.title}\n• **Newest:** ${newest.title}\nAdd them to **Compare** for the full table.`, propertyIds: ps.map((p) => p.id), links: [{ label: 'Open Compare', to: '/compare' }] }
}

function valuationFromText(raw: string, target?: Property): AssistantReply {
  if (target && target.listingType === 'sale') {
    const v = estimateValue({ city: target.city, category: target.category, sqft: target.sqft, beds: target.beds, baths: target.baths, yearBuilt: target.yearBuilt, amenities: target.amenities })
    const diff = ((target.price - v.value) / v.value) * 100
    return { agent: 'Property Valuation Agent', propertyIds: [target.id], text: `**Illustrative value of ${target.title}:** ${formatUSD(v.value)} (range ${formatUSD(v.low)}–${formatUSD(v.high)}, $${v.ppsf}/sq ft).\nThe list price ${formatUSD(target.price)} is **${Math.abs(diff).toFixed(1)}% ${diff >= 0 ? 'above' : 'below'}** this estimate.\n_Deterministic demo formula, not an appraisal._` }
  }
  const pq = parseQuery(raw)
  const sq = raw.replace(/,/g, '').match(/(\d{3,5})\s*(?:sq|square|sf)/i)
  const sqft = sq ? +sq[1] : pq.minSqft
  const yr = raw.match(/(?:built|year|from)\s*(?:in\s*)?((?:18|19|20)\d{2})/i)
  const city = pq.city
  if (!city || !sqft) {
    return { agent: 'Property Valuation Agent', text: `I can estimate a value. Tell me the **city** (one of ${Object.keys(METRO_PPSF).join(', ')}) and the **size in sq ft**, plus beds, baths and year built if you know them. Example: *"value of a 3-bed, 2-bath, 2,100 sq ft house in Austin built in 2012"*.`, links: [{ label: 'Valuation tool', to: '/dashboard/ai/valuation' }] }
  }
  const v = estimateValue({ city, category: (pq.category ?? 'House') as PropertyCategory, sqft, beds: pq.beds ?? Math.max(1, Math.round(sqft / 750)), baths: pq.baths ?? 2, yearBuilt: yr ? +yr[1] : 2005, amenities: pq.amenities })
  return { agent: 'Property Valuation Agent', text: `**Illustrative estimate:** ${formatUSD(v.value)} (range ${formatUSD(v.low)}–${formatUSD(v.high)}), about **$${v.ppsf}/sq ft**, confidence ${v.confidence}%.\nBased on: ${pq.category ?? 'House'} · ${formatSqft(sqft)} · ${city} benchmark $${v.basePpsf}/sq ft${pq.beds ? ` · ${pq.beds} bd` : ''}${yr ? ` · built ${yr[1]}` : ''}${pq.amenities.length ? ` · ${pq.amenities.join(', ')}` : ''}.\n${v.lines.slice(1).map((l) => `• ${l.label}: ${l.impact >= 0 ? '+' : '−'}${formatUSD(Math.abs(l.impact))}`).join('\n')}\n_Demo formula, not an appraisal._`, links: [{ label: 'Full valuation breakdown', to: '/dashboard/ai/valuation' }] }
}

function mortgageAnswer(raw: string): AssistantReply {
  const t = raw.toLowerCase().replace(/,/g, '')
  const priceM = t.match(/\$?\s*(\d+(?:\.\d+)?)\s*(million|m|k|thousand)?\s*(?:home|house|property|loan|condo|mortgage|price)?/)
  const price = (() => {
    const cands = [...t.matchAll(/\$?\s*(\d+(?:\.\d+)?)\s*(million|mil|m|k|thousand)?\b(?!\s*(?:%|percent|year|yr))/g)].map((m) => money(m[0]) ?? 0).filter((x) => x >= 20000)
    return cands[0] ?? (priceM ? money(priceM[0]) : null)
  })()
  const downM = t.match(/(\d+(?:\.\d+)?)\s*(?:%|percent)\s*(?:down|deposit)/)
  const rateM = t.match(/(\d+(?:\.\d+)?)\s*(?:%|percent)\s*(?:interest|rate|apr)?(?!\s*down)/)
  const yearsM = t.match(/(10|15|20|25|30)\s*(?:-|\s)?(?:year|yr)/)
  if (!price) return { agent: 'Calculator', text: 'Tell me the **home price** (and optionally down payment %, interest rate and term), e.g. *"monthly payment on a $650k home with 10% down at 6.5% for 30 years"*.', links: [{ label: 'Mortgage calculator', to: '/calculators' }] }
  const downPct = downM ? +downM[1] : 20
  const rate = rateM && (!downM || rateM[1] !== downM[1]) ? +rateM[1] : 6.75
  const years = yearsM ? +yearsM[1] : 30
  const m = mortgage({ price, downPct, ratePct: rate, years, taxRatePct: 1.1, insuranceYear: 2400, hoaMonth: 0, pmiRatePct: 0.6 })
  return {
    agent: 'Calculator',
    text: `**Estimated monthly payment: ${formatUSD(m.total)}** on a ${formatUSD(price)} home
• Down payment ${downPct}% = ${formatUSD(m.down)} → loan ${formatUSD(m.loan)}
• Principal & interest (${rate}% · ${years} yrs): **${formatUSD(m.pi)}**
• Property tax (est. 1.1%/yr): ${formatUSD(m.tax)} · Insurance: ${formatUSD(m.insurance)}${m.pmi ? ` · PMI: ${formatUSD(m.pmi)}` : ''}
• Total interest over the loan: ${formatUSD(m.totalInterest)}
${rateM ? '' : '_I assumed a 6.75% rate; tell me your actual rate for a precise figure._ '}_Estimate only; not a loan offer._`,
    links: [{ label: 'Adjust in calculator', to: '/calculators' }],
  }
}

function affordAnswer(raw: string): AssistantReply {
  const t = raw.toLowerCase().replace(/,/g, '')
  const incM = t.match(/(?:earn|make|income|salary|paid)[^0-9$]{0,20}\$?\s*(\d+(?:\.\d+)?)\s*(k|thousand|m)?/) ?? t.match(/\$?\s*(\d+(?:\.\d+)?)\s*(k|thousand)?\s*(?:a|per)?\s*(?:year|yr|annually|annual)/)
  if (!incM) return { agent: 'Calculator', text: 'Tell me your **annual household income** (and any monthly debt payments and savings for a down payment), e.g. *"I earn $120k a year, pay $500 a month on a car and have $60k saved"*.', links: [{ label: 'Affordability calculator', to: '/calculators' }] }
  const income = money(incM[0].replace(/^[^0-9$]+/, '')) ?? 0
  const debtM = t.match(/\$?\s*(\d+(?:\.\d+)?)\s*(k)?\s*(?:a|per)\s*month/)
  const debts = debtM ? money(debtM[0]) ?? 0 : 0
  const saveM = t.match(/(?:saved|savings|down payment of|have)\s*\$?\s*(\d+(?:\.\d+)?)\s*(k|thousand)?/)
  const down = saveM ? money(saveM[0].replace(/^[^0-9$]+/, '')) ?? 0 : 0
  const a = affordability({ annualIncome: income, monthlyDebts: debts, downPayment: down, ratePct: 6.75, years: 30, taxRatePct: 1.1, insuranceYear: 2400, hoaMonth: 0 })
  return {
    agent: 'Calculator',
    text: `With **${formatUSD(income)}/year** income${debts ? `, ${formatUSD(debts)}/month debts` : ''}${down ? ` and ${formatUSD(down)} down` : ''}:
• Housing budget (28/36 rule): **${formatUSD(a.housingBudget)}/month**, limited by the ${a.limitedBy} ratio
• Estimated maximum price: **${formatUSD(a.maxPrice)}** (loan ≈ ${formatUSD(a.loan)} at 6.75%, 30 yrs, incl. tax and insurance)
_Guideline only; a lender's pre-approval sets your real budget._`,
    links: [{ label: 'Affordability calculator', to: '/calculators' }],
  }
}

// personal (role-aware) answers
function personal(n: Normalized, c: AssistantContext): AssistantReply | null {
  const u = c.user
  const wantsMine = has(n, 'my', 'mine', 'i have', 'do i', 'am i', 'did i', 'status')
  const title = (id: string) => c.properties.find((p) => p.id === id)?.title ?? 'a property'
  const today = isoDate(new Date())
  const ask = (what: string): AssistantReply => ({ text: `Sign in to see ${what}.`, links: [{ label: 'Sign in', to: '/login' }] })

  if (wantsMine && has(n, 'offer', 'counter')) {
    if (!u) return ask('your offers')
    const mine = c.offers.filter((o) => u.role !== 'buyer' || o.buyerId === u.id)
    if (!mine.length) return { agent: 'Broker Agent', text: u.role === 'buyer' ? "You haven't made any offers yet. Open a for-sale listing and choose **Submit an offer**." : 'No offers on your listings yet.', links: [{ label: 'Offers', to: '/dashboard/offers' }] }
    const lines = mine.slice(0, 6).map((o) => `• **${title(o.propertyId)}**: ${formatUSD(o.amount)}${o.counterAmount ? ` (counter ${formatUSD(o.counterAmount)})` : ''} · **${o.status}**${o.status === 'Countered' && u.role === 'buyer' ? ' → respond to the counter' : (o.status === 'Submitted' || o.status === 'Under Review') && u.role !== 'buyer' ? ' → accept, reject or counter' : ''}`)
    return { agent: 'Broker Agent', text: `You have **${mine.length} offer${mine.length > 1 ? 's' : ''}**:\n${lines.join('\n')}`, links: [{ label: 'Open offers', to: '/dashboard/offers' }] }
  }
  if (has(n, 'tour') && (wantsMine || has(n, 'upcoming', 'next', 'scheduled', 'when is'))) {
    if (!u) return ask('your viewings')
    const mine = c.appointments.filter((a) => (u.role !== 'buyer' || a.buyerId === u.id) && a.date >= today && ['Requested', 'Confirmed', 'Rescheduled'].includes(a.status)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
    if (!mine.length) return { agent: 'Appointment Agent', text: 'No upcoming viewings. Open any listing and choose **Request a viewing**.', links: [{ label: 'Appointments', to: '/dashboard/appointments' }] }
    return { agent: 'Appointment Agent', text: `**Upcoming viewings (${mine.length})**\n${mine.slice(0, 6).map((a) => `• ${formatDate(a.date)} at ${formatTime(a.time)}: **${title(a.propertyId)}** (${a.status})`).join('\n')}`, links: [{ label: 'Manage appointments', to: '/dashboard/appointments' }] }
  }
  if ((wantsMine || has(n, 'deal', 'under contract')) && has(n, 'deal', 'closing', 'close', 'escrow', 'under contract', 'transaction')) {
    if (!u) return ask('your closings')
    const mine = c.deals.filter((d) => u.role !== 'buyer' || d.buyerId === u.id)
    const open = mine.filter((d) => d.status === 'Under Contract')
    if (!mine.length) return { agent: 'Broker Agent', text: 'No deals yet. A deal starts when a seller accepts an offer.', links: [{ label: 'Closings', to: '/dashboard/closings' }] }
    const lines = mine.slice(0, 5).map((d) => { const next = d.steps.find((s) => s.status === 'Pending'); return `• **${title(d.propertyId)}**: ${formatUSD(d.price)} · ${d.status}${d.status === 'Under Contract' && next ? ` · next: ${next.label} (due ${formatDate(next.dueDate)})` : ''}` })
    return { agent: 'Broker Agent', text: `**${open.length} under contract**, ${mine.length - open.length} closed or cancelled:\n${lines.join('\n')}`, links: [{ label: 'Closing tracker', to: '/dashboard/closings' }] }
  }
  if (wantsMine && has(n, 'house', 'listing') && u?.role === 'seller') {
    const mine = c.properties.filter((p) => p.sellerId === u.id)
    if (!mine.length) return { text: 'You have no listings yet. Go to **Add Property**.', links: [{ label: 'Add property', to: '/dashboard/listings/new' }] }
    const by = mine.reduce<Record<string, number>>((a, p) => ((a[p.status] = (a[p.status] ?? 0) + 1), a), {})
    return { text: `You have **${mine.length} listing${mine.length > 1 ? 's' : ''}**: ${Object.entries(by).map(([k, v]) => `${v} ${k}`).join(', ')}.\n${fmtList(mine)}`, propertyIds: mine.slice(0, 5).map((p) => p.id), links: [{ label: 'My listings', to: '/dashboard/listings' }] }
  }
  if (has(n, 'lead', 'pipeline', 'hot lead', 'hottest', 'crm', 'prospect') && (u?.role === 'agent' || u?.role === 'admin')) {
    const leads = u.role === 'admin' ? c.leads : c.leads.filter((l) => l.agentId === u.id)
    if (!leads.length) return { agent: 'Broker Agent', text: 'Your CRM has no leads yet. Leads are created automatically when buyers contact you, sign a buyer agreement or request a viewing, or you can add one under **Leads**.', links: [{ label: 'Leads', to: '/dashboard/leads' }] }
    const a = analyzePipeline(leads)
    return { agent: has(n, 'score', 'qualify', 'hot', 'hottest', 'best') ? 'Lead Qualification Agent' : 'Broker Agent', text: `**Pipeline:** ${a.open} open of ${a.total} · conversion ${a.conv}% · pipeline value ${formatUSD(a.pipelineValue)}\n${Object.entries(a.byStage).map(([k, v]) => `${k}: ${v}`).join(' · ')}\n\n**Hottest leads**\n${a.hot.map((l) => `• ${l.name}: score ${l.score} · ${l.stage}`).join('\n')}\n\n**Next best actions**\n${a.actions.slice(0, 4).map((x) => `• ${x}`).join('\n')}`, links: [{ label: 'Pipeline', to: '/dashboard/pipeline' }] }
  }
  if (has(n, 'follow', 'follow up', 'follow-up', 'reminder', 'task', 'todo') && (u?.role === 'agent' || u?.role === 'admin')) {
    const mine = c.followUps.filter((f) => !f.done && (u.role === 'admin' || f.agentId === u.id)).sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    if (!mine.length) return { agent: 'Follow-Up Agent', text: 'No open follow-ups.', links: [{ label: 'Follow-ups', to: '/dashboard/follow-ups' }] }
    return { agent: 'Follow-Up Agent', text: `**Open follow-ups (${mine.length})**, ${mine.filter((f) => f.dueDate < today).length} overdue:\n${mine.slice(0, 6).map((f) => `• ${f.dueDate < today ? '⚠️ ' : ''}${f.title}: due ${formatDate(f.dueDate)}`).join('\n')}`, links: [{ label: 'Follow-ups', to: '/dashboard/follow-ups' }] }
  }
  if (has(n, 'rent due', 'my rent', 'my lease', 'lease', 'rent') && wantsMine && u?.role === 'buyer') {
    const lease = c.leases.find((l) => l.tenantId === u.id && (l.status === 'Active' || l.status === 'Upcoming'))
    if (!lease) return { text: "You don't have a lease yet. Apply to a rental listing; when the landlord approves, the lease appears under **My Rental**." }
    const due = c.rentPayments.filter((p) => p.leaseId === lease.id && p.status !== 'Paid')
    return { text: `**Your lease:** ${title(lease.propertyId)} · ${formatUSD(lease.monthlyRent)}/mo · ${formatDate(lease.startDate)} – ${formatDate(lease.endDate)} (${lease.status})\n${due.length ? `Unpaid: ${due.map((p) => `${p.period} (${p.status})`).join(', ')}` : 'All rent payments are up to date.'}`, links: [{ label: 'My Rental', to: '/dashboard/my-rental' }] }
  }
  if (has(n, 'maintenance', 'repair') && wantsMine && u) {
    const mine = c.maintenance.filter((m) => u.role !== 'buyer' || m.tenantId === u.id)
    if (!mine.length) return { text: 'No maintenance requests.', links: [{ label: u.role === 'buyer' ? 'My Rental' : 'Rentals', to: u.role === 'buyer' ? '/dashboard/my-rental' : '/dashboard/rentals' }] }
    return { text: `**Maintenance requests**\n${mine.slice(0, 6).map((m) => `• ${m.title}: ${m.status} (${m.priority})`).join('\n')}` }
  }
  if (has(n, 'agreement') && wantsMine && u) {
    const mine = c.agreements.filter((a) => a.buyerId === u.id || a.agentId === u.id)
    if (!mine.length) return { text: 'No buyer agreements yet. You will be asked to sign one before your first viewing or offer on a for-sale home.', links: [{ label: 'Buyer agreements', to: '/dashboard/agreements' }] }
    return { text: `**Buyer agreements**\n${mine.map((a) => `• ${c.users.find((x) => x.id === (u.id === a.buyerId ? a.agentId : a.buyerId))?.name}: ${a.feePct}% · ${a.status} · expires ${formatDate(a.expiresAt)}`).join('\n')}` }
  }
  if (has(n, 'document') && wantsMine && u) {
    const mine = c.documents.filter((d) => d.ownerId === u.id)
    if (!mine.length) return { agent: 'Document Agent', text: 'You have not uploaded any documents yet.', links: [{ label: 'Documents', to: '/dashboard/documents' }] }
    return { agent: 'Document Agent', text: `**Your documents (${mine.length})**\n${mine.slice(0, 6).map((d) => `• ${d.name}: ${d.category} · review ${d.reviewStatus} · integrity ${d.status}`).join('\n')}\nOpen the Document Agent for field extraction and missing-field checks.`, links: [{ label: 'Documents', to: '/dashboard/documents' }] }
  }
  if (u?.role === 'admin' && has(n, 'pending', 'approve', 'approval', 'review', 'verify', 'waiting')) {
    const agents = c.users.filter((x) => x.role === 'agent' && x.approval === 'pending')
    const listings = c.properties.filter((p) => p.status === 'Under Review')
    const docs = c.documents.filter((d) => d.reviewStatus === 'Pending Review')
    return { text: `**Waiting for you**\n• Agent licenses to verify: **${agents.length}**${agents.length ? ` (${agents.map((a) => a.name).join(', ')})` : ''}\n• Listings to approve: **${listings.length}**${listings.length ? ` (${listings.map((p) => p.title).join(', ')})` : ''}\n• Documents to review: **${docs.length}**`, links: [{ label: 'Agent verification', to: '/dashboard/users?role=agent' }, { label: 'Listing approvals', to: '/dashboard/approvals' }, { label: 'Document review', to: '/dashboard/document-review' }] }
  }
  return null
}

// "open houses this weekend", "my open houses", "any open house in Miami"
function openHouseAnswer(raw: string, c: AssistantContext): AssistantReply {
  const t = raw.toLowerCase()
  const city = parseQuery(raw).city
  const now = new Date(), today = isoDate(now)
  const day = (add: number) => isoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + add))
  const dow = now.getDay()
  let from = today, to = '9999', when = ''
  if (/weekend/.test(t)) {
    const next = /next weekend/.test(t) ? 7 : 0
    from = day((dow === 0 ? 0 : 6 - dow) + next); to = day((dow === 0 ? 0 : 7 - dow) + next); when = next ? ' next weekend' : ' this weekend'
  } else if (/today|tonight|\baaj\b/.test(t)) { to = today; when = ' today' }
  else if (/tomorrow/.test(t)) { from = to = day(1); when = ' tomorrow' }
  else if (/this week/.test(t)) { to = day((7 - dow) % 7); when = ' this week' }
  const clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  const mine = /\bmy\b|\bmere\b|\bmeri\b/.test(t) && c.user
  const all = (c.openHouses ?? [])
    .map((o) => ({ o, p: c.properties.find((x) => x.id === o.propertyId) }))
    .filter((x): x is { o: OpenHouse; p: Property } => !!x.p && x.p.status === 'Active' && !x.o.cancelled && (x.o.date > today || (x.o.date === today && x.o.end > clock)))
    .filter(({ o, p }) => (!city || p.city === city) && (!mine || o.attendees.includes(c.user!.id) || o.hostId === c.user!.id || p.agentId === c.user!.id || p.sellerId === c.user!.id))
    .sort((a, b) => (a.o.date + a.o.start).localeCompare(b.o.date + b.o.start))
  const hits = all.filter(({ o }) => o.date >= from && o.date <= to)
  const show = (l: typeof all) => l.slice(0, 5).map(({ o, p }) => `• ${formatDate(o.date)}, ${formatTime(o.start)} – ${formatTime(o.end)}: **${p.title}**, ${p.city}, ${p.state} (${o.attendees.length}/${o.capacity} registered)`).join('\n')
  const links = [{ label: 'All open houses', to: '/open-houses' }]
  const what = `${mine ? 'open houses of yours' : 'open houses'}${city ? ` in ${city}` : ''}`
  if (hits.length) return { agent: 'Appointment Agent', text: `**${hits.length} ${hits.length === 1 ? what.replace('houses', 'house') : what}${when}:**\n${show(hits)}`, propertyIds: [...new Set(hits.slice(0, 5).map((x) => x.p.id))], links }
  if (all.length) return { agent: 'Appointment Agent', text: `No ${what}${when}. The next ones are:\n${show(all)}`, propertyIds: [...new Set(all.slice(0, 5).map((x) => x.p.id))], links }
  return { agent: 'Appointment Agent', text: `There are no upcoming ${what} right now. You can still open a listing and choose **Request a viewing**.`, links }
}

// market statistics
function marketStats(raw: string, n: Normalized, c: AssistantContext): AssistantReply | null {
  const pq = parseQuery(`${raw} ${n.text}`)
  let pool = onMarket(c)
  if (pq.listingType) pool = pool.filter((p) => p.listingType === pq.listingType)
  if (pq.city) pool = pool.filter((p) => p.city === pq.city)
  else if (pq.state) pool = pool.filter((p) => p.state === pq.state)
  if (pq.category) pool = pool.filter((p) => p.category === pq.category)
  const where = `${pq.category ? pq.category.toLowerCase() + ' ' : ''}${pq.listingType === 'rent' ? 'rentals' : pq.listingType === 'sale' ? 'homes for sale' : 'listings'}${pq.city ? ` in ${pq.city}` : pq.state ? ` in ${pq.state}` : ''}`
  if (!onMarket(c).length) return { text: 'There are **no active listings yet**. Listings appear once a seller lists a home with a verified agent and the administrator approves it.', links: [{ label: 'List a property', to: '/dashboard/listings/new' }] }
  if (has(n, 'how many', 'count', 'number of', 'total')) {
    const cities = [...new Set(pool.map((p) => p.city))]
    return { agent: 'Property Search Agent', text: `There ${pool.length === 1 ? 'is' : 'are'} **${pool.length} active ${where}**${cities.length > 1 ? ` across ${cities.length} cities (${cities.join(', ')})` : ''}.`, propertyIds: pool.slice(0, 4).map((p) => p.id) }
  }
  if (!pool.length) return { agent: 'Property Search Agent', text: `I couldn't find any active ${where}. Cities with listings right now: ${[...new Set(onMarket(c).map((p) => p.city))].join(', ')}.` }
  if (has(n, 'average', 'avg', 'typical', 'median', 'price per')) {
    const avg = pool.reduce((s, p) => s + p.price, 0) / pool.length
    const ppsf = pool.reduce((s, p) => s + p.price / p.sqft, 0) / pool.length
    const sorted = [...pool].sort((a, b) => a.price - b.price)
    const median = sorted[Math.floor(sorted.length / 2)].price
    return { agent: 'Property Search Agent', text: `For **${pool.length} active ${where}**: average **${formatUSD(avg)}**${pool[0].listingType === 'rent' && pq.listingType === 'rent' ? '/mo' : ''}, median ${formatUSD(median)}, about **$${Math.round(ppsf)}/sq ft**.` }
  }
  if (has(n, 'cheap')) {
    const s = [...pool].sort((a, b) => a.price - b.price).slice(0, 3)
    return { agent: 'Property Search Agent', text: `**Lowest-priced ${where}:**\n${fmtList(s)}`, propertyIds: s.map((p) => p.id) }
  }
  if (has(n, 'expensive')) {
    const s = [...pool].sort((a, b) => b.price - a.price).slice(0, 3)
    return { agent: 'Property Search Agent', text: `**Highest-priced ${where}:**\n${fmtList(s)}`, propertyIds: s.map((p) => p.id) }
  }
  if (has(n, 'biggest', 'largest', 'big')) {
    const s = [...pool].sort((a, b) => b.sqft - a.sqft).slice(0, 3)
    return { agent: 'Property Search Agent', text: `**Largest ${where}:**\n${fmtList(s)}`, propertyIds: s.map((p) => p.id) }
  }
  if (has(n, 'newest', 'latest', 'recent', 'new')) {
    const s = [...pool].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3)
    return { agent: 'Property Search Agent', text: `**Newest ${where}:**\n${fmtList(s)}`, propertyIds: s.map((p) => p.id) }
  }
  if (has(n, 'city', 'cities', 'where', 'location', 'locations', 'areas')) {
    const by = pool.reduce<Record<string, number>>((a, p) => ((a[`${p.city}, ${p.state}`] = (a[`${p.city}, ${p.state}`] ?? 0) + 1), a), {})
    return { agent: 'Property Search Agent', text: `**Listings by city:**\n${Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `• ${k}: ${v}`).join('\n')}` }
  }
  return null
}

// knowledge base
function kbRank(n: Normalized): { e: KBEntry; score: number }[] {
  return KB.map((e) => ({ e, score: overlap(n, e.keywords) + (has(n, ...e.title.toLowerCase().split(/\W+/).filter((w) => w.length > 4 && !STOP.has(w))) ? 0.5 : 0) }))
    .filter((x) => x.score > 0).sort((a, b) => b.score - a.score)
}

// main entry
export function assistantReply(input: string, c: AssistantContext): AssistantReply {
  const raw = input.trim()
  const n = normalize(raw)
  const u = c.user
  const first = u?.name.split(' ')[0]
  const words = n.tokens.filter((w) => !STOP.has(w))

  if (!raw) return { text: 'Ask me anything about homes, buying, selling, renting or how EstateVerse works.' }

  // small talk
  if (n.tokens.length <= 6 && has(n, 'hello', 'hi', 'hey', 'good morning', 'good afternoon', 'good evening', 'salaam', 'yo'))
    return { text: `Hello${first ? ` ${first}` : ''}! I'm the EstateVerse assistant. Ask me in your own words: "3-bed house in Miami under $750k", "what is earnest money?", "what's the HOA on [a listing]?", "my offers", or "how does closing work?".` }
  if (n.tokens.length <= 6 && has(n, 'thanks', 'thank', 'thx', 'great', 'perfect', 'awesome', 'ok', 'okay', 'cool'))
    return { text: `You're welcome${first ? `, ${first}` : ''}! Anything else? I can search homes, explain any step of buying, selling or renting, estimate values and payments, or check your offers, viewings and closings.` }
  if (n.tokens.length <= 5 && has(n, 'bye', 'goodbye', 'see you'))
    return { text: 'Goodbye, and good luck with your move!' }
  if (has(n, 'who are you', 'are you human', 'are you real', 'are you ai', 'chatgpt', 'your name', 'are you a bot'))
    return { text: "I'm the **EstateVerse Assistant**, a demo AI that runs entirely in your browser. I don't use an external language model: I understand your question with local language rules, then answer from live EstateVerse data, built-in calculators, and a curated US real-estate knowledge base, routing to the right one of the 8 AI agents." }

  // calculations
  if (has(n, 'afford', 'affordability', 'how much house', 'budget') && /\d/.test(raw)) return affordAnswer(raw)
  if ((has(n, 'payment', 'monthly', 'emi', 'per month') && has(n, 'loan', 'house', 'price', 'buy') || has(n, 'mortgage payment', 'monthly payment', 'calculate payment')) && /\d/.test(raw)) return mortgageAnswer(raw)
  if (has(n, 'afford', 'how much house') && !/\d/.test(raw)) return affordAnswer(raw)

  // "what is" / "how does" questions go to the knowledge base first
  const kb = kbRank(n)
  const howTo = has(n, 'what is', 'what are', 'what does', 'how does', 'how do i', 'how do you', 'how to', 'how can i', 'what happens', 'explain', 'meaning of', 'define', 'why do', 'why is', 'who pays', 'do i need', 'should i', 'difference between', 'tell me about')
  const statusAsk = has(n, 'pending', 'upcoming', 'due', 'status', 'how many', 'average', 'cheapest', 'my offers', 'my viewings', 'my leads', 'my rent', 'my listings')
  const namedNow = findNamedProperties(raw, c.properties)
  if (/open[\s-]?houses?\b/i.test(raw)) {
    const asksHow = howTo || /\b(how|why|schedule|host|register)\b/i.test(raw)
    if (!asksHow || /weekend|today|tomorrow|this week|upcoming|\bmy\b/i.test(raw)) return openHouseAnswer(raw, c)
    const info = KB.find((e) => e.id === 'open-house')!
    return { agent: 'Knowledge Base', text: info.answer, links: info.links }
  }
  if (howTo && !statusAsk && !namedNow.length && kb[0]?.score >= 1.5) {
    const top = kb[0].e
    const related = kb.slice(1, 3).filter((x) => x.score >= 1).map((x) => x.e.title)
    return { agent: 'Knowledge Base', text: `${top.answer}${related.length ? `\n\n_Related: ${related.join(' · ')}_` : ''}`, links: top.links }
  }

  // personal / role-aware
  const mine = personal(n, c)
  if (mine) return mine

  // referenced or named property
  const refs = referenced(n, raw, c)
  if (has(n, 'compare', 'vs', 'versus', 'difference between', 'better', 'which one')) {
    const pool = refs.length >= 2 ? refs.slice(0, 4) : c.lastPropertyIds.map((id) => c.properties.find((p) => p.id === id)).filter(Boolean).slice(0, 4) as Property[]
    if (pool.length >= 2) return compare(pool)
    if (refs.length < 2) return { agent: 'Property Search Agent', text: 'Tell me which homes to compare (use their names), or search first and then say **"compare these"**.' }
  }
  if (has(n, 'value', 'worth', 'appraisal value', 'fair price', 'overpriced', 'underpriced', 'estimate')) {
    if (refs.length) return valuationFromText(raw, refs[0])
    if (!kbRank(n).some((x) => x.score >= 2 && ['appraisal', 'pricing'].includes(x.e.id)) || /\d/.test(raw)) return valuationFromText(raw)
  }
  if (refs.length) {
    const p = refs[0]
    const fact = propertyFact(n, p, c)
    if (fact) return { agent: 'Property Search Agent', text: fact, propertyIds: [p.id] }
    if (has(n, 'tour', 'see', 'visit', 'book')) return { agent: 'Appointment Agent', text: `To tour **${p.title}**, open it and choose **Request a viewing**${p.listingType === 'sale' ? ' (you’ll sign the buyer agreement with the listing agent first)' : ''}. I’ll show available slots for the agent.`, propertyIds: [p.id], links: [{ label: 'Open listing', to: `/property/${p.id}` }] }
    if (has(n, 'offer')) return { text: `To make an offer on **${p.title}**, open it → **Submit an offer** and enter price, earnest money, financing, contingencies and closing date.`, propertyIds: [p.id], links: [{ label: 'Open listing', to: `/property/${p.id}` }] }
    return { agent: 'Property Search Agent', text: summarize(p, c), propertyIds: [p.id], links: [{ label: 'Open listing', to: `/property/${p.id}` }] }
  }

  // recommendations
  if (has(n, 'recommend', 'suggest', 'suit', 'suits', 'for me', 'best for', 'good for me', 'match me')) {
    const live = onMarket(c)
    if (!live.length) return { agent: 'Recommendation Agent', text: 'There are no active listings to recommend yet.' }
    const pq = parseQuery(raw)
    const pref = { budget: pq.maxPrice ?? c.preferences?.budget ?? 900000, city: pq.city ?? c.preferences?.city ?? 'Any', category: pq.category ?? c.preferences?.category ?? 'Any', beds: pq.beds ?? c.preferences?.beds ?? 0, baths: pq.baths ?? c.preferences?.baths ?? 0, amenities: pq.amenities.length ? pq.amenities : c.preferences?.amenities ?? [], listingType: pq.listingType ?? c.preferences?.listingType ?? 'sale' }
    const recs = recommend(live, pref, c.saved).slice(0, 4)
    if (!recs.length) return { agent: 'Recommendation Agent', text: `No ${pref.listingType === 'rent' ? 'rentals' : 'homes for sale'} match yet. Try a different city or budget.` }
    return { agent: 'Recommendation Agent', text: `**Recommended for you** (budget ${formatUSD(pref.budget)}${pref.city !== 'Any' ? `, ${pref.city}` : ''}${pref.beds ? `, ${pref.beds}+ bd` : ''}):\n${recs.map((r) => `• ${line(r.property)}: **${r.match}% match**; ${r.reasons[0] ?? ''}`).join('\n')}\nSet your preferences under **Recommended** to personalise this.`, propertyIds: recs.map((r) => r.property.id), links: [{ label: 'Tune preferences', to: '/dashboard/recommended' }] }
  }

  // agents directory
  if (has(n, 'agent') && has(n, 'list', 'which agents', 'find', 'available', 'best agent', 'all', 'show', 'agents') && !has(n, 'ai agent', 'ai agents', '8 agents', 'eight agents', 'commission', 'fee', 'pay', 'pays', 'become', 'register', 'join')) {
    const agents = c.users.filter((x) => x.role === 'agent' && x.active && (x.approval ?? 'approved') === 'approved')
    if (!agents.length) return { text: 'No verified agents yet. Agents register with a license number and the administrator verifies them.', links: [{ label: 'Join as an agent', to: '/register?role=agent' }] }
    return { text: `**Verified agents (${agents.length})**\n${agents.map((a) => `• **${a.name}**: ${a.city}, ${a.state} · ${a.licenseState ? `licensed in ${a.licenseState} · ` : ''}${a.dealsClosed ?? 0} deals closed · ${c.properties.filter((p) => p.agentId === a.id && p.status === 'Active').length} active listings`).join('\n')}`, links: [{ label: 'Find an agent', to: '/agents' }] }
  }

  // market stats
  if (has(n, 'how many', 'count', 'number of', 'average', 'avg', 'median', 'cheap', 'expensive', 'biggest', 'largest', 'newest', 'latest', 'cities', 'which cities', 'price per')) {
    const st = marketStats(raw, n, c)
    if (st) return st
  }

  // property search vs knowledge
  const pq = parseQuery(`${raw} ${n.text}`)
  const strongSearch = !!(pq.city || pq.state || pq.maxPrice || pq.minPrice || pq.beds !== undefined || pq.category || (pq.amenities.length && has(n, 'house', 'find', 'show', 'search', 'looking', 'want')))
  const questiony = has(n, 'what', 'how', 'why', 'when', 'explain', 'meaning', 'mean', 'define', 'should', 'difference', 'is it', 'do i need', 'tell me about')
  if (strongSearch && !(questiony && kb[0]?.score >= 3)) {
    const live = onMarket(c).filter((p) => !pq.listingType || p.listingType === pq.listingType)
    if (!live.length) return { agent: 'Property Search Agent', text: onMarket(c).length ? `There are no active ${pq.listingType === 'rent' ? 'rentals' : 'homes for sale'} right now.` : 'There are **no active listings yet**, so nothing to search. Listings appear once a seller lists a home with a verified agent and the admin approves it.' }
    const res = scoreProperties(live, pq)
    const strong = res.filter((r) => r.score >= 60).slice(0, 5)
    const chips = describeParsed(pq).map((x) => `${x.label}: ${x.value}`).join(' · ')
    if (!strong.length) {
      const near = res.slice(0, 3)
      return { agent: 'Property Search Agent', text: `I understood: ${chips || 'a general search'}.\nNo strong matches right now. The closest options:\n${near.map((r) => `• ${line(r.property)} (${r.score}%): ${r.misses.slice(0, 2).join(', ')}`).join('\n')}\nTry widening the budget or another city.`, propertyIds: near.map((r) => r.property.id) }
    }
    return { agent: 'Property Search Agent', text: `I understood: ${chips}.\nFound **${strong.length} match${strong.length > 1 ? 'es' : ''}**:\n${strong.map((r) => `• ${line(r.property)} · **${r.score}%**`).join('\n')}\nAsk "compare these", "tell me about the first one" or "what's the HOA on the second?".`, propertyIds: strong.map((r) => r.property.id) }
  }

  if (kb.length && kb[0].score >= 1) {
    const top = kb[0].e
    const related = kb.slice(1, 3).filter((x) => x.score >= 1).map((x) => x.e.title)
    return { agent: 'Knowledge Base', text: `${top.answer}${related.length ? `\n\n_Related: ${related.join(' · ')}_` : ''}`, links: top.links }
  }

  if (words.some((w) => ['house', 'apartment', 'condo', 'townhouse', 'villa', 'loft', 'buy', 'rent'].includes(w))) {
    const live = onMarket(c)
    if (live.length) {
      const res = scoreProperties(live, pq).slice(0, 4)
      return { agent: 'Property Search Agent', text: `Here are some available homes. Tell me a city, budget or number of bedrooms to narrow it down:\n${res.map((r) => `• ${line(r.property)}`).join('\n')}`, propertyIds: res.map((r) => r.property.id) }
    }
  }

  // not understood, suggest something
  const guess = KB.map((e) => ({ e, s: e.keywords.filter((k) => words.some((w) => w.length > 3 && (k.includes(w) || w.includes(k)))).length })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 3)
  return {
    text: `I'm not sure I understood "${raw.length > 80 ? raw.slice(0, 80) + '…' : raw}". Could you rephrase it?${guess.length ? `\nDid you mean: ${guess.map((g) => `**${g.e.title}**`).join(', ')}?` : ''}
You can ask things like:
• "4-bedroom house in Dallas under $1.5 million with a pool"
• "How does escrow work?" or "What is earnest money?"
• "What's the HOA on Brickell Skyline Condo?" or "Is the first one pet friendly?"
• "Monthly payment on a $600k home with 10% down"
• "My offers", "my viewings", "my closings", or "my leads" (agents)`,
  }
}

export const SUGGESTED_QUESTIONS = [
  'How does EstateVerse work, step by step?',
  'Find a 3-bedroom house in Miami under $750,000 with a pool',
  'What is earnest money and how much is typical?',
  'Monthly payment on a $650k home with 10% down at 6.5%',
  'What happens after my offer is accepted?',
  'How many homes are for sale and which cities?',
  'Any open houses this weekend?',
]

// lead numbers for the broker agent
export function analyzePipeline(leads: Lead[]) {
  const open = leads.filter((l) => l.stage !== 'Closed')
  const byStage = leads.reduce<Record<string, number>>((a, l) => ((a[l.stage] = (a[l.stage] ?? 0) + 1), a), {})
  const stale = open.filter((l) => Date.now() - new Date(l.updatedAt).getTime() > 5 * 86400000)
  const hot = [...open].sort((a, b) => b.score - a.score).slice(0, 5)
  const pipelineValue = open.filter((l) => l.intent === 'Buy').reduce((s, l) => s + l.budget, 0)
  const closed = leads.filter((l) => l.stage === 'Closed')
  const conv = leads.length ? Math.round((closed.length / leads.length) * 100) : 0
  const actions: string[] = []
  hot.forEach((l) => {
    const a =
      l.stage === 'New Lead' ? 'Make first contact within 24 hours' :
      l.stage === 'Contacted' ? (l.preApproved ? 'Move to Qualified and send matching listings' : 'Request mortgage pre-approval') :
      l.stage === 'Qualified' ? 'Schedule property viewings' :
      l.stage === 'Property Viewing' ? 'Debrief the viewing; discuss offer strategy' :
      l.stage === 'Offer' ? 'Follow up with the listing side on offer status' :
      'Prepare counter-offer analysis and comps'
    actions.push(`${l.name} (${l.score}): ${a}`)
  })
  stale.slice(0, 3).forEach((l) => actions.push(`Re-engage ${l.name}: no activity in ${Math.floor((Date.now() - new Date(l.updatedAt).getTime()) / 86400000)} days`))
  return { total: leads.length, open: open.length, byStage, stale, hot, pipelineValue, conv, closedValue: closed.reduce((s, l) => s + (l.closedValue ?? 0), 0), actions }
}
