import type { PropertyCategory } from '@/types'

/**
 * ILLUSTRATIVE deterministic valuation. Not a trained ML model and not an appraisal.
 * Base $/sq ft figures are rounded demo assumptions for each metro.
 */
export const METRO_PPSF: Record<string, number> = {
  'New York': 1180, 'San Francisco': 1050, 'Los Angeles': 760, Boston: 820, Seattle: 610, 'San Diego': 720, Miami: 560,
  Austin: 410, Chicago: 360, Dallas: 290, Houston: 245, Orlando: 255,
}

const CATEGORY_FACTOR: Record<PropertyCategory, number> = { House: 1, Villa: 1.18, Townhouse: 0.95, Condo: 0.97, Apartment: 0.92, Loft: 1.05 }
const AMENITY_PREMIUM: Record<string, number> = {
  'Swimming Pool': 0.04, Waterfront: 0.12, 'Ocean View': 0.08, 'City View': 0.03, Garage: 0.02, 'Smart Home': 0.015, 'Solar Panels': 0.02,
  'Wine Cellar': 0.015, Gym: 0.01, Doorman: 0.02, 'Gated Community': 0.02, 'Home Office': 0.01, 'Rooftop Deck': 0.015, Fireplace: 0.01,
}

export interface ValuationInput { city: string; category: PropertyCategory; sqft: number; beds: number; baths: number; yearBuilt: number; amenities: string[] }
export interface ValuationLine { label: string; impact: number; note: string }
export interface ValuationResult { value: number; low: number; high: number; ppsf: number; confidence: number; lines: ValuationLine[]; basePpsf: number }

export function estimateValue(i: ValuationInput): ValuationResult {
  const basePpsf = METRO_PPSF[i.city] ?? 320
  const base = basePpsf * i.sqft
  const lines: ValuationLine[] = [{ label: 'Metro base', impact: base, note: `${i.sqft.toLocaleString('en-US')} sq ft × $${basePpsf}/sq ft (${i.city} demo benchmark)` }]
  let value = base

  const catF = CATEGORY_FACTOR[i.category]
  const catImpact = value * (catF - 1)
  lines.push({ label: `Property type (${i.category})`, impact: catImpact, note: `${catF >= 1 ? '+' : ''}${Math.round((catF - 1) * 100)}% type adjustment` })
  value += catImpact

  const age = new Date().getFullYear() - i.yearBuilt
  const ageF = age <= 5 ? 0.06 : age <= 15 ? 0.02 : age <= 40 ? -0.03 : age <= 90 ? -0.06 : 0.02 // historic character premium
  const ageImpact = value * ageF
  lines.push({ label: `Age (${age} yrs)`, impact: ageImpact, note: age > 90 ? 'Historic character premium' : ageF >= 0 ? 'Newer construction premium' : 'Age-related depreciation' })
  value += ageImpact

  const expectedBeds = Math.max(1, Math.round(i.sqft / 750))
  const bedF = Math.max(-0.06, Math.min(0.06, (i.beds - expectedBeds) * 0.025))
  const bathF = Math.max(-0.04, Math.min(0.05, (i.baths - Math.max(1, i.beds - 1)) * 0.02))
  const roomImpact = value * (bedF + bathF)
  lines.push({ label: `Layout (${i.beds} bd / ${i.baths} ba)`, impact: roomImpact, note: 'Bedroom & bathroom count vs. size-typical layout' })
  value += roomImpact

  const amenF = Math.min(0.25, i.amenities.reduce((s, a) => s + (AMENITY_PREMIUM[a] ?? 0.005), 0))
  const amenImpact = value * amenF
  if (i.amenities.length) lines.push({ label: `Amenities (${i.amenities.length})`, impact: amenImpact, note: `+${(amenF * 100).toFixed(1)}% combined premium` })
  value += amenImpact

  value = Math.round(value / 1000) * 1000
  const confidence = Math.max(62, Math.min(92, 88 - (METRO_PPSF[i.city] ? 0 : 15) - (i.sqft > 6000 ? 8 : 0) - (age > 90 ? 5 : 0)))
  const spread = (100 - confidence) / 100 + 0.04
  return {
    value,
    low: Math.round((value * (1 - spread)) / 1000) * 1000,
    high: Math.round((value * (1 + spread)) / 1000) * 1000,
    ppsf: Math.round(value / i.sqft),
    confidence,
    lines,
    basePpsf,
  }
}
