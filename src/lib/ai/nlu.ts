/**
 * Lightweight natural-language understanding for the EstateVerse assistant (runs locally, no external model):
 * normalisation, synonym expansion (incl. common Roman-Urdu/Hindi words), typo tolerance and keyword scoring.
 */

const CONTRACTIONS: [RegExp, string][] = [
  [/\bwhat's\b/g, 'what is'], [/\bwhats\b/g, 'what is'], [/\bhow's\b/g, 'how is'], [/\bi'm\b/g, 'i am'], [/\bim\b/g, 'i am'], [/\bcan't\b/g, 'cannot'],
  [/\bdon't\b/g, 'do not'], [/\bdoesn't\b/g, 'does not'], [/\bisn't\b/g, 'is not'], [/\bwon't\b/g, 'will not'], [/\bi've\b/g, 'i have'], [/\bthat's\b/g, 'that is'],
  [/\bwanna\b/g, 'want to'], [/\bgonna\b/g, 'going to'], [/\bpls\b|\bplz\b/g, 'please'], [/\bu\b/g, 'you'], [/\bur\b/g, 'your'], [/\br\b/g, 'are'],
  [/\bk\b/g, 'thousand'], [/\bsqft\b|\bsq\.? ?ft\b|\bsquare feet\b/g, 'sqft'], [/\bbr\b|\bbd\b|\bbeds?\b|\bbedrooms?\b|\bbhk\b/g, 'bedroom'],
  [/\bba\b|\bbaths?\b|\bbathrooms?\b/g, 'bathroom'], [/\bhoa'?s\b/g, 'hoa'],
]

/** Roman-Urdu / Hindi → English keywords (meaning only; replies stay in English). */
const ROMAN_URDU: Record<string, string> = {
  ghar: 'house', makan: 'house', makaan: 'house', kothi: 'house', flat: 'apartment', kamra: 'bedroom', kamre: 'bedroom', kamray: 'bedroom',
  kiraya: 'rent', kiraye: 'rent', kirae: 'rent', kirayedar: 'tenant', sasta: 'cheap', saste: 'cheap', sasti: 'cheap', mehnga: 'expensive', mehenga: 'expensive', mehngi: 'expensive',
  kitna: 'how much', kitni: 'how much', kitne: 'how much', hote: '', hota: '', hoti: '', karna: '', karta: '', kare: '', pe: 'on', par: 'on', liye: 'for', kya: 'what', kaise: 'how', kese: 'how', kaisay: 'how', kahan: 'where', kab: 'when', kyun: 'why', kyon: 'why',
  khareedna: 'buy', khareed: 'buy', kharidna: 'buy', bechna: 'sell', bech: 'sell', dikhao: 'show', dikha: 'show', batao: 'tell', bataen: 'tell', bataye: 'tell',
  chahiye: 'want', chahye: 'want', hai: 'is', hain: 'are', mera: 'my', meri: 'my', mere: 'my', paisa: 'money', paise: 'money', qeemat: 'price', keemat: 'price', daam: 'price',
  sheher: 'city', shehar: 'city', bara: 'big', bada: 'big', chota: 'small', chhota: 'small', naya: 'new', nayi: 'new', purana: 'old', salam: 'hello', assalam: 'hello', aoa: 'hello',
  shukriya: 'thanks', shukria: 'thanks', madad: 'help', mujhe: 'me', aur: 'and', ya: 'or', wala: '', wali: '', ke: '', ki: '', ka: '', mein: 'in', main: 'in', se: 'from',
}

/** Domain synonyms → canonical keyword used by intent rules. */
const SYNONYMS: Record<string, string> = {
  home: 'house', homes: 'house', houses: 'house', property: 'house', properties: 'house', listing: 'house', listings: 'house', place: 'house', places: 'house', residence: 'house',
  condos: 'condo', condominium: 'condo', apartments: 'apartment', apt: 'apartment', apts: 'apartment', townhome: 'townhouse', townhomes: 'townhouse', townhouses: 'townhouse', villas: 'villa', lofts: 'loft',
  purchase: 'buy', purchasing: 'buy', buying: 'buy', bought: 'buy', selling: 'sell', sold: 'sell', renting: 'rent', rental: 'rent', rentals: 'rent', lease: 'rent', leasing: 'rent',
  cost: 'price', costs: 'price', priced: 'price', pricing: 'price', worth: 'value', valuation: 'value', appraise: 'value', estimate: 'value', estimated: 'value',
  cheapest: 'cheap', affordable: 'cheap', lowest: 'cheap', inexpensive: 'cheap', priciest: 'expensive', costliest: 'expensive', highest: 'expensive', luxury: 'expensive',
  mortgage: 'loan', mortgages: 'loan', loans: 'loan', financing: 'loan', finance: 'loan', lender: 'loan', emi: 'payment', installment: 'payment', payments: 'payment',
  realtor: 'agent', realtors: 'agent', broker: 'agent', brokers: 'agent', agents: 'agent',
  viewing: 'tour', viewings: 'tour', showing: 'tour', showings: 'tour', visit: 'tour', visits: 'tour', appointment: 'tour', appointments: 'tour', tours: 'tour',
  offers: 'offer', bid: 'offer', bids: 'offer', counteroffer: 'counter', counter_offer: 'counter',
  pool: 'swimming_pool', pools: 'swimming_pool', garages: 'garage', parking: 'garage', pets: 'pet', dog: 'pet', dogs: 'pet', cat: 'pet', cats: 'pet',
  documents: 'document', docs: 'document', paperwork: 'document', papers: 'document', file: 'document',
  leads: 'lead', prospects: 'lead', clients: 'lead', followups: 'follow', reminders: 'reminder', tasks: 'task', deals: 'deal', agreements: 'agreement',
  contracts: 'contract', closings: 'closing', approvals: 'approval', inspections: 'inspection', commissions: 'commission', fees: 'fee',
}

export const STOP = new Set(['a', 'an', 'the', 'is', 'are', 'am', 'i', 'me', 'my', 'you', 'your', 'to', 'of', 'in', 'on', 'for', 'and', 'or', 'it', 'this', 'that', 'do', 'does', 'can', 'could', 'would', 'should', 'please', 'with', 'about', 'tell', 'what', 'how', 'show', 'give', 'want', 'need', 'some', 'any', 'there', 'be', 'at', 'from', 'by', 'have', 'has'])

/** Words the assistant knows; used to correct typos (e.g. "morgage" → "mortgage"). */
const VOCAB = [
  'mortgage', 'earnest', 'escrow', 'closing', 'contingency', 'contingencies', 'inspection', 'appraisal', 'preapproval', 'approved', 'approval', 'insurance', 'property', 'properties',
  'apartment', 'townhouse', 'condo', 'house', 'bedroom', 'bathroom', 'garage', 'swimming', 'expensive', 'cheapest', 'affordable', 'recommend', 'recommendation', 'compare', 'valuation',
  'agreement', 'commission', 'disclosure', 'listing', 'listings', 'register', 'registration', 'password', 'document', 'documents', 'verification', 'verify', 'maintenance', 'tenant',
  'landlord', 'deposit', 'security', 'available', 'neighborhood', 'interest', 'payment', 'monthly', 'average', 'available', 'schedule', 'viewing', 'offer', 'counter', 'negotiate',
  'qualification', 'qualify', 'follow', 'pipeline', 'broker', 'agent', 'agents', 'seller', 'buyer', 'rental', 'lease', 'application', 'income', 'credit', 'score', 'down', 'refinance',
  'title', 'walkthrough', 'property', 'taxes', 'homeowners', 'association', 'warranty', 'renovation', 'investment', 'investor', 'capital', 'exchange', 'foreclosure', 'eviction',
  'miami', 'chicago', 'houston', 'dallas', 'austin', 'seattle', 'boston', 'orlando', 'francisco', 'angeles', 'diego', 'york',
]

function lev(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    let rowMin = i
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (cur[j] < rowMin) rowMin = cur[j]
    }
    if (rowMin > max) return max + 1
    prev = cur
  }
  return prev[b.length]
}

const corrected = new Map<string, string>()
export function correctWord(w: string): string {
  if (w.length < 5 || VOCAB.includes(w) || /\d/.test(w)) return w
  const hit = corrected.get(w)
  if (hit) return hit
  const max = w.length >= 8 ? 2 : 1
  let best = w
  let bestD = max + 1
  for (const v of VOCAB) {
    const d = lev(w, v, max)
    if (d < bestD) { best = v; bestD = d }
  }
  const res = bestD <= max ? best : w
  corrected.set(w, res)
  return res
}

export interface Normalized { raw: string; text: string; tokens: string[]; set: Set<string> }

/** Lower-case, expand contractions/abbreviations, translate Roman-Urdu, fix typos, map synonyms. */
export function normalize(input: string): Normalized {
  let t = ' ' + input.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9$.,%'/\-\s?]/g, ' ') + ' '
  for (const [re, rep] of CONTRACTIONS) t = t.replace(re, rep)
  const words = t.split(/\s+/).filter(Boolean)
  const out: string[] = []
  for (let w of words) {
    w = w.replace(/^[,.'?]+|[,.'?]+$/g, '')
    if (!w) continue
    if (ROMAN_URDU[w] !== undefined) { if (ROMAN_URDU[w]) out.push(...ROMAN_URDU[w].split(' ')); continue }
    w = correctWord(w)
    out.push(w)
  }
  const text = ' ' + out.join(' ') + ' '
  const tokens = out.map((w) => SYNONYMS[w] ?? w)
  return { raw: input, text, tokens, set: new Set(tokens) }
}

/** True when any of the keywords/phrases occur. Phrases are matched against the normalised text. */
export function has(n: Normalized, ...keys: string[]) {
  return keys.some((k) => (k.includes(' ') ? n.text.includes(` ${k} `) || n.text.includes(` ${k}`) : n.set.has(k) || n.text.includes(` ${k} `)))
}

/** Similarity of a question to a keyword list (0..1), used to rank knowledge-base answers. */
export function overlap(n: Normalized, keywords: string[]) {
  let hit = 0
  for (const k of keywords) {
    if (!k.includes(' ')) { if (has(n, k)) hit += 1; continue }
    if (has(n, k)) { hit += 2; continue }
    const parts = k.split(' ').filter((w) => !STOP.has(w))
    const got = parts.filter((w) => n.set.has(w) || n.text.includes(` ${w} `)).length
    if (parts.length && got === parts.length) hit += 1.25
    else if (parts.length > 1 && got / parts.length >= 0.5) hit += 0.5
  }
  return hit
}

/** Ordinal / pronoun references to the previous result list ("the first one", "second", "it", "this house"). */
export function referenceIndex(n: Normalized): number | 'all' | null {
  if (has(n, 'these', 'them', 'those', 'both', 'all of them')) return 'all'
  const ord: [string, number][] = [['first', 0], ['1st', 0], ['second', 1], ['2nd', 1], ['third', 2], ['3rd', 2], ['fourth', 3], ['4th', 3], ['last', -1]]
  for (const [w, i] of ord) if (has(n, w)) return i
  if (has(n, 'it', 'this one', 'that one', 'this house', 'that house', 'this property', 'that property', 'this home', 'that home', 'its')) return 0
  return null
}
