import type { Property, SystemConfig, User } from '@/types'
import { LEAD_PAINT_YEAR } from '@/types'
import { seedProperties } from './seed'

// the app starts with only one admin account
// everything else is created by using the app
export const ADMIN_EMAIL = 'admin@estateverse.com'
export const ADMIN_PASSWORD = 'Admin@1234'

export const initialUsers = (): User[] => [
  {
    id: 'u_admin', name: 'Platform Administrator', email: ADMIN_EMAIL, role: 'admin', phone: '(212) 555-0100', city: 'New York', state: 'NY',
    passwordSalt: 'a3b85f44c26379d2459be2b7d0f27fb6', passwordHash: 'f1731e7504b4e4b2e49891d0ff83f3a6197e2e0a0a70bf6c38741a291e633d31',
    title: 'Platform Administrator', active: true, verified: true, createdAt: new Date().toISOString(),
  },
]

export const initialConfig: SystemConfig = {
  allowRegistrations: true, requireListingApproval: true, maintenanceBanner: false, aiAgentsEnabled: true, maxUploadMb: 10, demoLatencyMs: 900,
}

// 18 sample listings, admin can import them
const STARTER_IDS = ['p_001', 'p_002', 'p_004', 'p_006', 'p_007', 'p_009', 'p_010', 'p_011', 'p_012', 'p_015', 'p_017', 'p_020', 'p_022', 'p_023', 'p_025', 'p_026', 'p_028', 'p_030']

export function starterListings(sellerId: string, agentId: string): Property[] {
  const now = new Date().toISOString()
  return seedProperties
    .filter((p) => STARTER_IDS.includes(p.id))
    .map((p, i) => ({
      ...structuredClone(p),
      id: `p_s${String(i + 1).padStart(2, '0')}_${Date.now().toString(36)}`,
      sellerId, agentId, status: 'Active' as const, views: 0, featured: i < 6, createdAt: now, submittedAt: now,
      priceHistory: [{ price: p.price, at: now }],
      leadPaint: p.yearBuilt < LEAD_PAINT_YEAR ? { status: 'none-known' as const, notes: 'Seller has no knowledge of lead-based paint or hazards; no reports available.', disclosedAt: now } : undefined,
    }))
}
