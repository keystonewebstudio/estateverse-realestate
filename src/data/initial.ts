import type { Property, SystemConfig, User } from '@/types'
import { LEAD_PAINT_YEAR } from '@/types'
import { seedProperties } from './seed'

/**
 * CLEAN START. EstateVerse ships with a single platform administrator and no other data.
 * Every agent, seller, buyer, listing, lead, offer and document is created by real use of the app,
 * in the order it happens in a US brokerage:
 *   Admin → Agent registers (license) → Admin verifies → Seller lists → Admin approves → Buyer searches,
 *   signs a buyer agreement, tours, offers → Seller/Agent negotiate → Closing tracker → Sold.
 *
 * Password "Admin@1234" is stored only as a salted PBKDF2-SHA-256 hash (100,000 iterations).
 */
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

/** 18 starter listings (14 for sale, 4 rentals) across US metros, optionally imported by the admin. */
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
