import { describe, expect, it } from 'vitest'
import { affordability, balanceAfter, investment, monthlyPI, mortgage } from '@/lib/calculators'
import { makePDF, toCSV } from '@/lib/export'
import { hashPassword, sha256Text, verifyPassword, generateSalt } from '@/lib/crypto'
import { accessForPath, canAccess, canAccessPath } from '@/config/access'
import { allowedLeadStages, canMoveLead, canOfferTransition, listingTransitions, validateDocumentFile } from '@/lib/permissions'
import { seedProperties, seedUsers, DEMO_PASSWORD } from '@/data/seed'
import { recommend } from '@/lib/ai/recommend'
import { parseQuery } from '@/lib/ai/search'

const u = (id: string) => seedUsers.find((x) => x.id === id)!

describe('calculators', () => {
  it('computes standard 30-year amortisation ($400k @ 6% = $2,398.20)', () => {
    expect(monthlyPI(400_000, 6, 30)).toBeCloseTo(2398.2, 1)
  })
  it('handles a 0% rate and amortises to zero balance', () => {
    expect(monthlyPI(120_000, 0, 10)).toBeCloseTo(1000, 6)
    expect(balanceAfter(300_000, 6.5, 30, 360)).toBeLessThan(0.01)
  })
  it('adds PMI only when the down payment is under 20%', () => {
    const base = { price: 500_000, ratePct: 7, years: 30, taxRatePct: 1.2, insuranceYear: 1800, hoaMonth: 100, pmiRatePct: 0.5 }
    expect(mortgage({ ...base, downPct: 20 }).pmi).toBe(0)
    const low = mortgage({ ...base, downPct: 10 })
    expect(low.pmi).toBeCloseTo((450_000 * 0.005) / 12, 6)
    expect(low.total).toBeCloseTo(low.pi + low.tax + low.insurance + low.hoa + low.pmi, 6)
    expect(low.tax).toBeCloseTo(500, 6)
  })
  it('affordability: the max price exactly consumes the 28/36 housing budget', () => {
    const i = { annualIncome: 120_000, monthlyDebts: 500, downPayment: 60_000, ratePct: 6.5, years: 30, taxRatePct: 1.1, insuranceYear: 2000, hoaMonth: 0 }
    const r = affordability(i)
    expect(r.housingBudget).toBeCloseTo(Math.min(10_000 * 0.28, 10_000 * 0.36 - 500), 6)
    const payment = monthlyPI(r.maxPrice - i.downPayment, i.ratePct, i.years) + (r.maxPrice * 0.011) / 12 + 2000 / 12
    expect(payment).toBeCloseTo(r.housingBudget, 4)
    expect(affordability({ ...i, annualIncome: 0 }).maxPrice).toBe(0)
  })
  it('investment metrics follow NOI / cash-flow definitions', () => {
    const r = investment({ price: 400_000, downPct: 25, closingCostsPct: 3, ratePct: 7, years: 30, monthlyRent: 3000, vacancyPct: 5, taxYear: 6000, insuranceYear: 1500, hoaMonth: 0, maintenancePct: 5, managementPct: 8 })
    expect(r.grossRent).toBe(36_000)
    expect(r.noi).toBeCloseTo(36_000 - 1800 - (6000 + 1500 + 36_000 * 0.13), 6)
    expect(r.capRate).toBeCloseTo((r.noi / 400_000) * 100, 6)
    expect(r.cashFlow).toBeCloseTo(r.noi - monthlyPI(300_000, 7, 30) * 12, 6)
    expect(r.cashOnCash).toBeCloseTo((r.cashFlow / 112_000) * 100, 6)
  })
})

describe('export', () => {
  it('escapes CSV fields per RFC 4180', () => {
    const csv = toCSV(['a', 'b'], [['plain', 'has,comma'], ['quote "x"', 'line\nbreak']])
    expect(csv).toBe('a,b\r\nplain,"has,comma"\r\n"quote ""x""","line\nbreak"')
  })
  it('produces a structurally valid multi-page PDF', () => {
    const rows = Array.from({ length: 160 }, (_, i) => [`p_${i}`, `Listing ${i}`, 1000 * i])
    const bytes = makePDF('Test Report', 'filters: none', ['ID', 'Title', 'Price'], rows)
    const text = new TextDecoder('latin1').decode(bytes)
    expect(text.startsWith('%PDF-1.4')).toBe(true)
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true)
    const xref = +text.match(/startxref\n(\d+)/)![1]
    expect(text.slice(xref, xref + 4)).toBe('xref')
    const count = +text.match(/\/Type \/Pages \/Kids \[[^\]]*\] \/Count (\d+)/)![1]
    expect(count).toBeGreaterThan(1)
    // every xref offset must point at "N 0 obj"
    const offsets = [...text.slice(xref).matchAll(/(\d{10}) 00000 n/g)].map((m) => +m[1])
    offsets.forEach((o, i) => expect(text.slice(o, o + `${i + 1} 0 obj`.length)).toBe(`${i + 1} 0 obj`))
    expect(text).toContain('Listing 159')
  })
})

describe('crypto', () => {
  it('SHA-256 matches the standard test vector', async () => {
    expect(await sha256Text('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })
  it('PBKDF2 password hashing verifies only the right password', async () => {
    const salt = generateSalt()
    const h = await hashPassword('Secret123', salt)
    expect(h).toMatch(/^[a-f0-9]{64}$/)
    expect(await verifyPassword('Secret123', salt, h)).toBe(true)
    expect(await verifyPassword('secret123', salt, h)).toBe(false)
  })
  it('seed users store only hashes, and they verify the demo password', async () => {
    for (const user of seedUsers) {
      expect(JSON.stringify(user)).not.toContain(DEMO_PASSWORD)
      expect(user).not.toHaveProperty('password')
    }
    expect(await verifyPassword(DEMO_PASSWORD, u('u_buyer').passwordSalt, u('u_buyer').passwordHash)).toBe(true)
  })
})

describe('permissions', () => {
  const draft = { ...seedProperties[0], status: 'Draft' as const }
  it('sellers cannot publish directly when approval is required', () => {
    expect(listingTransitions(seedUsers, u('u_seller'), draft, true)).toEqual(['Under Review'])
    expect(listingTransitions(seedUsers, u('u_seller'), { ...draft, status: 'Under Review' }, true)).not.toContain('Active')
    expect(listingTransitions(seedUsers, u('u_seller'), draft, false)).toEqual(['Active'])
  })
  it('non-owners have no listing transitions; admins can approve', () => {
    expect(listingTransitions(seedUsers, u('u_seller2'), draft, true)).toEqual([])
    expect(listingTransitions(seedUsers, u('u_buyer'), draft, true)).toEqual([])
    expect(listingTransitions(seedUsers, u('u_admin'), { ...draft, status: 'Under Review' }, true)).toContain('Active')
  })
  it('CRM leads advance one stage at a time; Closed reopens only to Negotiation', () => {
    expect(canMoveLead('New Lead', 'Contacted')).toBe(true)
    expect(canMoveLead('New Lead', 'Closed')).toBe(false)
    expect(canMoveLead('Offer', 'Contacted')).toBe(true)
    expect(canMoveLead('Closed', 'New Lead')).toBe(false)
    expect(canMoveLead('Closed', 'Negotiation')).toBe(true)
    expect(allowedLeadStages('Qualified')).toEqual(['New Lead', 'Contacted', 'Qualified', 'Property Viewing'])
  })
  it('offers follow Submitted → Under Review → Countered → Accepted/Rejected', () => {
    expect(canOfferTransition('Submitted', 'Under Review')).toBe(true)
    expect(canOfferTransition('Accepted', 'Rejected')).toBe(false)
    expect(canOfferTransition('Rejected', 'Accepted')).toBe(false)
    expect(canOfferTransition('Countered', 'Under Review')).toBe(false)
  })
  it('route access map protects role-specific pages, including broker-only', () => {
    expect(canAccessPath(u('u_buyer'), '/dashboard/leads')).toBe(false)
    expect(canAccessPath(u('u_agent'), '/dashboard/users')).toBe(false)
    expect(canAccessPath(u('u_seller'), '/dashboard/discover')).toBe(false)
    expect(canAccessPath(u('u_admin'), '/dashboard/users?role=agent')).toBe(true)
    expect(canAccessPath(u('u_agent'), '/dashboard/leads/l_01')).toBe(true)
    expect(canAccess(u('u_agent'), accessForPath('/dashboard/team'))).toBe(true) // broker
    expect(canAccess(u('u_agent2'), accessForPath('/dashboard/team'))).toBe(false) // ordinary agent
    expect(canAccessPath(null, '/dashboard')).toBe(false)
  })
  it('validates document type and size', () => {
    expect(validateDocumentFile({ name: 'a.pdf', type: 'application/pdf', size: 1000 }, 10).ok).toBe(true)
    expect(validateDocumentFile({ name: 'a.exe', type: 'application/x-msdownload', size: 1000 }, 10).ok).toBe(false)
    expect(validateDocumentFile({ name: 'big.pdf', type: 'application/pdf', size: 11 * 1048576 }, 10).ok).toBe(false)
    expect(validateDocumentFile({ name: 'empty.txt', type: 'text/plain', size: 0 }, 10).ok).toBe(false)
  })
})

describe('AI services (deterministic demo logic)', () => {
  it('parses the specification example query', () => {
    const q = parseQuery('Find me a modern 3-bedroom house in Miami under $750,000 with a swimming pool and garage')
    expect(q).toMatchObject({ city: 'Miami', state: 'FL', maxPrice: 750_000, beds: 3, category: 'House', style: 'modern' })
    expect(q.amenities).toEqual(expect.arrayContaining(['Swimming Pool', 'Garage']))
  })
  it('changing preferences changes recommendations (Workflow J)', () => {
    const live = seedProperties.filter((p) => p.status === 'Active')
    const a = recommend(live, { budget: 800_000, city: 'Miami', category: 'Any', beds: 2, baths: 1, amenities: [], listingType: 'sale' })[0]
    const b = recommend(live, { budget: 1_000_000, city: 'Seattle', category: 'Any', beds: 2, baths: 1, amenities: [], listingType: 'sale' })[0]
    expect(a.property.city).toBe('Miami')
    expect(b.property.city).toBe('Seattle')
  })
})
