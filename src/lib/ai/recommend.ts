import type { Lead, Property } from '@/types'
import { formatUSD } from '@/lib/utils'

export interface Preferences { budget: number; city: string; category: string; beds: number; baths: number; amenities: string[]; listingType: 'sale' | 'rent' }
export interface Recommendation { property: Property; match: number; reasons: string[]; matched: string[] }

/** Deterministic content-based ranking (weighted feature similarity + saved-property affinity). */
export function recommend(props: Property[], pref: Preferences, savedIds: string[] = []): Recommendation[] {
  const saved = props.filter((p) => savedIds.includes(p.id))
  const savedCats = new Set(saved.map((p) => p.category))
  const savedCities = new Set(saved.map((p) => p.city))
  return props
    .filter((p) => p.listingType === pref.listingType && !savedIds.includes(p.id))
    .map((p) => {
      const reasons: string[] = []
      const matched: string[] = []
      let s = 0
      // Budget (30)
      if (p.price <= pref.budget) { s += 30 - Math.min(10, ((pref.budget - p.price) / pref.budget) * 20); reasons.push(`${formatUSD(p.price)} fits your ${formatUSD(pref.budget)} budget`); matched.push('Budget') }
      else if (p.price <= pref.budget * 1.1) { s += 14; reasons.push('Within 10% of budget — room to negotiate') }
      // Location (25)
      if (pref.city === 'Any' || p.city === pref.city) { s += 25; matched.push('Location'); if (pref.city !== 'Any') reasons.push(`In your preferred city, ${p.city}`) }
      else if (savedCities.has(p.city)) { s += 10; reasons.push(`In ${p.city}, where you've saved homes`) }
      // Type (12)
      if (pref.category === 'Any' || p.category === pref.category) { s += 12; matched.push('Type') }
      else if (savedCats.has(p.category)) { s += 6; reasons.push(`Similar to ${p.category.toLowerCase()}s you saved`) }
      // Beds/Baths (15)
      if (p.beds >= pref.beds) { s += 9; matched.push('Bedrooms'); if (p.beds > pref.beds) reasons.push(`Extra bedroom (${p.beds})`) }
      else if (p.beds === pref.beds - 1) s += 4
      if (p.baths >= pref.baths) { s += 6; matched.push('Bathrooms') }
      // Amenities (18)
      const hits = pref.amenities.filter((a) => p.amenities.includes(a) || (a === 'Garage' && p.garage > 0))
      if (pref.amenities.length) {
        s += (hits.length / pref.amenities.length) * 18
        if (hits.length) { matched.push(...hits); reasons.push(`Includes ${hits.join(', ').toLowerCase()}`) }
      } else s += 9
      return { property: p, match: Math.round(Math.min(99, s)), reasons, matched }
    })
    .sort((a, b) => b.match - a.match)
}

/** Lead qualification — transparent rule-based scoring (demo). */
export interface LeadFactors { budget: number; timeline: Lead['timeline']; preApproved: boolean; source: Lead['source']; intent: Lead['intent']; engagement: number; hasPhone: boolean }
export function scoreLead(f: LeadFactors) {
  const factors: { label: string; points: number; max: number }[] = []
  const budgetPts = f.intent === 'Rent' ? (f.budget >= 4000 ? 15 : f.budget >= 2500 ? 11 : 7) : f.budget >= 1_500_000 ? 20 : f.budget >= 700_000 ? 16 : f.budget >= 400_000 ? 12 : 7
  factors.push({ label: 'Budget strength', points: budgetPts, max: 20 })
  const tl = { Immediately: 25, '1-3 months': 20, '3-6 months': 11, '6+ months': 4 }[f.timeline]
  factors.push({ label: 'Purchase timeline', points: tl, max: 25 })
  factors.push({ label: 'Mortgage pre-approval', points: f.preApproved ? 20 : 4, max: 20 })
  const src = { Referral: 15, 'Open House': 13, 'Zillow Referral': 11, Website: 10, 'AI Assistant': 10, 'Walk-in': 9, 'Social Media': 7 }[f.source]
  factors.push({ label: 'Lead source quality', points: src, max: 15 })
  factors.push({ label: 'Engagement level', points: Math.round((Math.min(10, f.engagement) / 10) * 15), max: 15 })
  factors.push({ label: 'Contact completeness', points: f.hasPhone ? 5 : 1, max: 5 })
  const score = factors.reduce((a, b) => a + b.points, 0)
  const status = score >= 80 ? 'Hot — Qualified' : score >= 60 ? 'Warm — Qualified' : score >= 40 ? 'Nurture' : 'Cold — Unqualified'
  const priority: Lead['priority'] = score >= 75 ? 'High' : score >= 50 ? 'Medium' : 'Low'
  const stage: Lead['stage'] = score >= 60 ? 'Qualified' : 'Contacted'
  return { score, status, priority, stage, factors }
}
