import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const uid = (prefix = 'id') => `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-4)}`

const usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
export const formatUSD = (n: number) => usd0.format(Math.round(n))
export const formatCompactUSD = (n: number) =>
  n >= 1_000_000 ? `$${(n / 1_000_000).toFixed(n >= 10_000_000 ? 1 : 2).replace(/\.?0+$/, '')}M` : n >= 1000 ? `$${Math.round(n / 1000)}K` : `$${n}`
export const formatNumber = (n: number) => new Intl.NumberFormat('en-US').format(Math.round(n))
export const formatSqft = (n: number) => `${formatNumber(n)} sq ft`

// MM/DD/YYYY from ISO date or datetime
export function formatDate(iso: string) {
  if (!iso) return '—'
  const d = iso.length === 10 ? new Date(iso + 'T12:00:00') : new Date(iso)
  if (isNaN(d.getTime())) return iso
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${mm}/${dd}/${d.getFullYear()}`
}

// 12-hour time from "HH:mm" or ISO datetime
export function formatTime(value: string) {
  let h: number, m: number
  if (/^\d{2}:\d{2}$/.test(value)) {
    ;[h, m] = value.split(':').map(Number)
  } else {
    const d = new Date(value)
    h = d.getHours()
    m = d.getMinutes()
  }
  const ap = h >= 12 ? 'PM' : 'AM'
  const hh = h % 12 === 0 ? 12 : h % 12
  return `${hh}:${String(m).padStart(2, '0')} ${ap}`
}

export const formatDateTime = (iso: string) => `${formatDate(iso)} · ${formatTime(iso)}`

export function timeAgo(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`
  return formatDate(iso)
}

export const isoDate = (d: Date) => {
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mm}-${dd}`
}
export const addDays = (n: number, base = new Date()) => {
  const d = new Date(base)
  d.setDate(d.getDate() + n)
  return d
}
export const daysAgoIso = (n: number, hour = 10) => {
  const d = addDays(-n)
  d.setHours(hour, (n * 7) % 60, 0, 0)
  return d.toISOString()
}

export const initials = (name: string) =>
  name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('')

export function formatPhone(raw: string) {
  const d = raw.replace(/\D/g, '').replace(/^1/, '').slice(0, 10)
  if (d.length < 4) return d
  if (d.length < 7) return `(${d.slice(0, 3)}) ${d.slice(3)}`
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

export const priceLabel = (price: number, type: 'sale' | 'rent') => (type === 'rent' ? `${formatUSD(price)}/mo` : formatUSD(price))

export function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms))
}

export function hashString(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export const US_STATES: Record<string, string> = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware',
  FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky',
  LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri',
  MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York',
  NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island',
  SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington',
  WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming', DC: 'District of Columbia',
}

export const AMENITIES = [
  'Swimming Pool', 'Garage', 'Central A/C', 'Hardwood Floors', 'Fireplace', 'Walk-in Closet', 'Smart Home', 'Gym',
  'Doorman', 'Rooftop Deck', 'Ocean View', 'City View', 'Backyard', 'Patio', 'In-unit Laundry', 'Pet Friendly',
  'Solar Panels', 'EV Charging', 'Home Office', 'Wine Cellar', 'Gated Community', 'Waterfront',
]

export const CITY_COORDS: Record<string, [number, number]> = {
  'New York': [40.7128, -74.006], 'Los Angeles': [34.0522, -118.2437], Miami: [25.7617, -80.1918], Houston: [29.7604, -95.3698],
  Chicago: [41.8781, -87.6298], Dallas: [32.7767, -96.797], 'San Francisco': [37.7749, -122.4194], Seattle: [47.6062, -122.3321],
  Austin: [30.2672, -97.7431], Boston: [42.3601, -71.0589], 'San Diego': [32.7157, -117.1611], Orlando: [28.5383, -81.3792],
}
