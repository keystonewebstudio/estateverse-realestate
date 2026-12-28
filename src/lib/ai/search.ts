import type { Property, PropertyCategory } from '@/types'
import { AMENITIES, CITY_COORDS, formatUSD } from '@/lib/utils'

export interface ParsedQuery {
  city?: string
  state?: string
  minPrice?: number
  maxPrice?: number
  beds?: number
  baths?: number
  category?: PropertyCategory
  listingType?: 'sale' | 'rent'
  amenities: string[]
  style?: string
  minSqft?: number
  tokens: string[]
}

const CITY_ALIASES: Record<string, string> = {
  nyc: 'New York', 'new york': 'New York', manhattan: 'New York', brooklyn: 'New York', la: 'Los Angeles', 'los angeles': 'Los Angeles',
  miami: 'Miami', houston: 'Houston', chicago: 'Chicago', dallas: 'Dallas', sf: 'San Francisco', 'san francisco': 'San Francisco',
  'bay area': 'San Francisco', seattle: 'Seattle', austin: 'Austin', boston: 'Boston', 'san diego': 'San Diego', orlando: 'Orlando',
}
const CITY_STATE: Record<string, string> = {
  'New York': 'NY', 'Los Angeles': 'CA', Miami: 'FL', Houston: 'TX', Chicago: 'IL', Dallas: 'TX', 'San Francisco': 'CA', Seattle: 'WA',
  Austin: 'TX', Boston: 'MA', 'San Diego': 'CA', Orlando: 'FL',
}
const STATE_WORDS: Record<string, string> = { florida: 'FL', texas: 'TX', california: 'CA', 'new york state': 'NY', illinois: 'IL', washington: 'WA', massachusetts: 'MA' }

const AMENITY_SYNONYMS: Record<string, string> = {
  pool: 'Swimming Pool', 'swimming pool': 'Swimming Pool', garage: 'Garage', parking: 'Garage', gym: 'Gym', fitness: 'Gym', doorman: 'Doorman',
  'ocean view': 'Ocean View', 'water view': 'Ocean View', 'city view': 'City View', view: 'City View', backyard: 'Backyard', yard: 'Backyard', garden: 'Backyard',
  fireplace: 'Fireplace', 'smart home': 'Smart Home', solar: 'Solar Panels', 'ev charging': 'EV Charging', 'home office': 'Home Office', office: 'Home Office',
  waterfront: 'Waterfront', lake: 'Waterfront', 'pet friendly': 'Pet Friendly', pets: 'Pet Friendly', dog: 'Pet Friendly', laundry: 'In-unit Laundry',
  rooftop: 'Rooftop Deck', patio: 'Patio', 'wine cellar': 'Wine Cellar', gated: 'Gated Community', 'hardwood': 'Hardwood Floors', 'a/c': 'Central A/C', 'air conditioning': 'Central A/C',
}
const CATEGORY_WORDS: Record<string, PropertyCategory> = {
  house: 'House', 'single-family': 'House', 'single family': 'House', condo: 'Condo', condominium: 'Condo', townhouse: 'Townhouse', townhome: 'Townhouse',
  apartment: 'Apartment', apt: 'Apartment', flat: 'Apartment', studio: 'Apartment', villa: 'Villa', mansion: 'Villa', estate: 'Villa', loft: 'Loft',
}

const money = (raw: string, suffix?: string) => {
  let n = parseFloat(raw.replace(/[,$]/g, ''))
  const s = (suffix ?? '').toLowerCase()
  if (s.startsWith('m')) n *= 1_000_000
  else if (s.startsWith('k')) n *= 1_000
  return Math.round(n)
}

export function parseQuery(input: string): ParsedQuery {
  const q = ' ' + input.toLowerCase().replace(/\s+/g, ' ') + ' '
  const out: ParsedQuery = { amenities: [], tokens: [] }

  for (const [alias, city] of Object.entries(CITY_ALIASES).sort((a, b) => b[0].length - a[0].length)) {
    if (new RegExp(`[^a-z]${alias}[^a-z]`).test(q)) { out.city = city; out.state = CITY_STATE[city]; break }
  }
  if (!out.city) for (const [w, st] of Object.entries(STATE_WORDS)) if (q.includes(w)) out.state = st

  const under = q.match(/(?:under|below|less than|max(?:imum)?|up to|no more than|budget(?: of)?|<)\s*\$?\s*([\d.,]+)\s*(million|mil|m|k|thousand)?/)
  if (under) out.maxPrice = money(under[1], under[2])
  const over = q.match(/(?:over|above|more than|at least|min(?:imum)?|>)\s*\$?\s*([\d.,]+)\s*(million|mil|m|k|thousand)?/)
  if (over && !/sq/.test(q.slice(q.indexOf(over[0]), q.indexOf(over[0]) + over[0].length + 6))) out.minPrice = money(over[1], over[2])
  const between = q.match(/between\s*\$?([\d.,]+)\s*(m|k|million)?\s*(?:and|-|to)\s*\$?([\d.,]+)\s*(m|k|million)?/)
  if (between) { out.minPrice = money(between[1], between[2] ?? between[4]); out.maxPrice = money(between[3], between[4]) }
  if (!out.maxPrice) {
    const bare = q.match(/\$\s*([\d.,]+)\s*(million|m|k)?/)
    if (bare) out.maxPrice = money(bare[1], bare[2])
  }

  const beds = q.match(/(\d+)\s*(?:-|\s)?(?:bed|bedroom|br|bd)/) ?? q.match(/(one|two|three|four|five|six)\s*(?:-|\s)?(?:bed|bedroom)/)
  if (beds) out.beds = isNaN(+beds[1]) ? ['one', 'two', 'three', 'four', 'five', 'six'].indexOf(beds[1]) + 1 : +beds[1]
  if (/studio/.test(q)) out.beds = out.beds ?? 0
  const baths = q.match(/(\d+(?:\.\d)?)\s*(?:-|\s)?(?:bath|bathroom|ba)/)
  if (baths) out.baths = +baths[1]
  const sqft = q.match(/([\d,]+)\s*(?:\+)?\s*(?:sq\.?\s*ft|square feet|sqft)/)
  if (sqft) out.minSqft = money(sqft[1])

  for (const [w, c] of Object.entries(CATEGORY_WORDS).sort((a, b) => b[0].length - a[0].length)) {
    if (new RegExp(`[^a-z]${w}s?[^a-z]`).test(q)) { out.category = c; break }
  }
  if (/\b(rent|rental|lease|for rent|per month|\/mo|monthly)\b/.test(q)) out.listingType = 'rent'
  else if (/\b(buy|purchase|for sale|own)\b/.test(q) || out.maxPrice && out.maxPrice > 20000) out.listingType = 'sale'

  for (const [w, a] of Object.entries(AMENITY_SYNONYMS).sort((x, y) => y[0].length - x[0].length)) {
    if (q.includes(w) && !out.amenities.includes(a)) {
      if (a === 'City View' && out.amenities.includes('Ocean View')) continue
      out.amenities.push(a)
    }
  }
  const style = q.match(/\b(modern|contemporary|classic|historic|luxury|craftsman|victorian|new construction|family)\b/)
  if (style) out.style = style[1]
  out.tokens = q.trim().split(' ').filter((t) => t.length > 2)
  return out
}

export interface ScoredProperty { property: Property; score: number; reasons: string[]; misses: string[] }

export function scoreProperties(props: Property[], pq: ParsedQuery): ScoredProperty[] {
  return props
    .map((p) => {
      let total = 0
      let got = 0
      const reasons: string[] = []
      const misses: string[] = []
      const crit = (weight: number, ok: boolean, yes: string, no: string) => {
        total += weight
        if (ok) { got += weight; reasons.push(yes) } else misses.push(no)
      }
      if (pq.city) crit(25, p.city === pq.city, `Located in ${p.city}, ${p.state}`, `Not in ${pq.city}`)
      else if (pq.state) crit(20, p.state === pq.state, `In ${p.state}`, `Outside ${pq.state}`)
      if (pq.listingType) crit(15, p.listingType === pq.listingType, p.listingType === 'rent' ? 'Available for rent' : 'Available for purchase', pq.listingType === 'rent' ? 'Not a rental' : 'Rental only')
      if (pq.maxPrice) {
        const ok = p.price <= pq.maxPrice
        const near = !ok && p.price <= pq.maxPrice * 1.08
        total += 20
        if (ok) { got += 20; reasons.push(`${formatUSD(p.price)} is within your ${formatUSD(pq.maxPrice)} budget`) }
        else if (near) { got += 10; misses.push(`Slightly over budget (${formatUSD(p.price)})`) }
        else misses.push(`Over budget (${formatUSD(p.price)})`)
      }
      if (pq.minPrice) crit(8, p.price >= pq.minPrice, `Above ${formatUSD(pq.minPrice)}`, `Below ${formatUSD(pq.minPrice)}`)
      if (pq.beds !== undefined) {
        total += 15
        if (p.beds >= pq.beds) { got += p.beds === pq.beds ? 15 : 12; reasons.push(`${p.beds} bedrooms`) } else if (p.beds === pq.beds - 1) { got += 6; misses.push(`Only ${p.beds} bedrooms`) } else misses.push(`Only ${p.beds} bedrooms`)
      }
      if (pq.baths) crit(6, p.baths >= pq.baths, `${p.baths} bathrooms`, `${p.baths} bathrooms`)
      if (pq.category) crit(12, p.category === pq.category, `${p.category} matches the requested type`, `${p.category}, not ${pq.category}`)
      if (pq.minSqft) crit(6, p.sqft >= pq.minSqft, `${p.sqft.toLocaleString('en-US')} sq ft`, `Smaller than ${pq.minSqft.toLocaleString('en-US')} sq ft`)
      pq.amenities.forEach((a) => crit(8, p.amenities.includes(a) || (a === 'Garage' && p.garage > 0), `Has ${a.toLowerCase()}`, `No ${a.toLowerCase()}`))
      if (pq.style === 'modern' || pq.style === 'contemporary' || pq.style === 'new construction') crit(5, p.yearBuilt >= 2010, `Built ${p.yearBuilt} (modern)`, `Built ${p.yearBuilt}`)
      if (pq.style === 'historic' || pq.style === 'victorian' || pq.style === 'classic' || pq.style === 'craftsman') crit(5, p.yearBuilt < 1950, `Historic ${p.yearBuilt} build`, `Built ${p.yearBuilt}`)
      if (pq.style === 'luxury') crit(5, p.price > 1_500_000, 'Luxury price tier', 'Not luxury tier')
      const score = total === 0 ? 50 : Math.round((got / total) * 100)
      return { property: p, score, reasons, misses }
    })
    .sort((a, b) => b.score - a.score || a.property.price - b.property.price)
}

export function describeParsed(pq: ParsedQuery) {
  const chips: { label: string; value: string }[] = []
  if (pq.city) chips.push({ label: 'Location', value: `${pq.city}, ${pq.state}` })
  else if (pq.state) chips.push({ label: 'State', value: pq.state })
  if (pq.listingType) chips.push({ label: 'Intent', value: pq.listingType === 'rent' ? 'Rent' : 'Buy' })
  if (pq.maxPrice) chips.push({ label: 'Max budget', value: formatUSD(pq.maxPrice) })
  if (pq.minPrice) chips.push({ label: 'Min price', value: formatUSD(pq.minPrice) })
  if (pq.category) chips.push({ label: 'Property type', value: pq.category })
  if (pq.beds !== undefined) chips.push({ label: 'Bedrooms', value: `${pq.beds}+` })
  if (pq.baths) chips.push({ label: 'Bathrooms', value: `${pq.baths}+` })
  if (pq.minSqft) chips.push({ label: 'Min size', value: `${pq.minSqft.toLocaleString('en-US')} sq ft` })
  if (pq.style) chips.push({ label: 'Style', value: pq.style })
  pq.amenities.forEach((a) => chips.push({ label: 'Amenity', value: a }))
  return chips
}

export const KNOWN_CITIES = Object.keys(CITY_COORDS)
export const KNOWN_AMENITIES = AMENITIES
