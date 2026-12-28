import type { Role, User } from '@/types'

/**
 * Single source of truth for dashboard route permissions.
 * Used by the router (RoleGate), the sidebar navigation and the post-login redirect.
 * Paths are relative to /dashboard.
 */
export interface Access { roles: Role[]; brokerOnly?: boolean }
const ALL: Role[] = ['buyer', 'seller', 'agent', 'admin']

export const ROUTE_ACCESS: Record<string, Access> = {
  '': { roles: ALL },
  profile: { roles: ALL },
  notifications: { roles: ALL },
  messages: { roles: ALL },
  appointments: { roles: ALL },
  offers: { roles: ALL },
  documents: { roles: ALL },
  'open-houses': { roles: ALL },
  closings: { roles: ALL },
  agreements: { roles: ['buyer', 'agent', 'admin'] },
  calculators: { roles: ALL },
  compare: { roles: ['buyer', 'agent', 'admin'] },
  verification: { roles: ['seller', 'agent', 'admin'] },
  recommended: { roles: ['buyer', 'agent'] },
  // buyer / tenant
  discover: { roles: ['buyer'] },
  saved: { roles: ['buyer'] },
  'saved-searches': { roles: ['buyer'] },
  recent: { roles: ['buyer'] },
  'my-rental': { roles: ['buyer'] },
  // seller / landlord + agents
  listings: { roles: ['seller', 'agent'] },
  'listings/new': { roles: ['seller'] },
  'listings/:id/edit': { roles: ['seller', 'agent', 'admin'] },
  inquiries: { roles: ['seller', 'agent'] },
  buyers: { roles: ['seller'] },
  rentals: { roles: ['seller', 'agent', 'admin'] },
  // agent / broker
  leads: { roles: ['agent', 'admin'] },
  'leads/:id': { roles: ['agent', 'admin'] },
  pipeline: { roles: ['agent', 'admin'] },
  qualification: { roles: ['agent', 'admin'] },
  'follow-ups': { roles: ['agent', 'admin'] },
  calendar: { roles: ['agent', 'admin'] },
  negotiations: { roles: ['seller', 'agent', 'admin'] },
  analytics: { roles: ['agent', 'admin'] },
  clients: { roles: ['agent'] },
  team: { roles: ['agent'], brokerOnly: true },
  // admin
  users: { roles: ['admin'] },
  properties: { roles: ['admin'] },
  approvals: { roles: ['admin'] },
  'document-review': { roles: ['admin'] },
  security: { roles: ['admin'] },
  logs: { roles: ['admin'] },
  reports: { roles: ['admin'] },
  'ai-monitoring': { roles: ['admin'] },
  config: { roles: ['admin'] },
  announcements: { roles: ['admin'] },
  // AI tools (all signed-in roles)
  'ai/agents': { roles: ALL },
  'ai/agents/:key': { roles: ALL },
  'ai/assistant': { roles: ALL },
  'ai/search': { roles: ALL },
  'ai/valuation': { roles: ALL },
  'ai/vision': { roles: ALL },
}

export function canAccess(user: User | null, access: Access | undefined) {
  if (!user || !access) return false
  if (!access.roles.includes(user.role)) return false
  if (access.brokerOnly && !user.isBroker) return false
  return true
}

/** Resolve a concrete URL path (e.g. /dashboard/leads/l_01?x=1) to its access rule. */
export function accessForPath(path: string): Access | undefined {
  const clean = path.split('?')[0].split('#')[0].replace(/\/+$/, '')
  if (!clean.startsWith('/dashboard')) return { roles: ALL } // public pages
  const rel = clean.replace(/^\/dashboard\/?/, '')
  if (rel in ROUTE_ACCESS) return ROUTE_ACCESS[rel]
  const parts = rel.split('/')
  const key = Object.keys(ROUTE_ACCESS).find((k) => {
    const kp = k.split('/')
    return kp.length === parts.length && kp.every((seg, i) => seg.startsWith(':') || seg === parts[i])
  })
  return key ? ROUTE_ACCESS[key] : undefined
}

export const canAccessPath = (user: User | null, path: string) => canAccess(user, accessForPath(path))
