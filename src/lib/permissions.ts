// all permission rules are here, used by the store and the pages
import type {
  Appointment, AppointmentStatus, Deal, DocRecord, Lead, LeadStage, ListingStatus, Offer, OfferStatus, Property, Role, User,
} from '@/types'
import { LEAD_STAGES } from '@/types'

export type Result = { ok: true; message?: string; id?: string } | { ok: false; error: string }
export const ok = (message?: string, id?: string): Result => ({ ok: true, message, id })
export const fail = (error: string): Result => ({ ok: false, error })

// agent licensing
// agent can work only after the admin checks the license
export const isWorkingAgent = (u: User | undefined | null) => !!u && u.role === 'agent' && u.active && (u.approval ?? 'approved') === 'approved'

// teams (broker vs agent)
// everyone in a broker team
export const teamAgentIds = (users: User[], broker: User) =>
  broker.isBroker ? [broker.id, ...users.filter((u) => u.role === 'agent' && u.brokerId === broker.id).map((u) => u.id)] : [broker.id]

// agents whose records this user can manage
// broker sees the team only if admin allows it
export function managedAgentIds(users: User[], user: User): string[] | 'all' {
  if (user.role === 'admin') return 'all'
  if (user.role === 'agent') return user.isBroker && user.teamAccess ? teamAgentIds(users, user) : [user.id]
  return []
}
const inScope = (users: User[], user: User, agentId: string) => {
  const s = managedAgentIds(users, user)
  return s === 'all' || (!!agentId && s.includes(agentId))
}
// access follows the current agent of the property
// so the old agent loses access after a change
const agentInScope = (users: User[], user: User, p: Property | undefined, recordAgentId: string) => user.role === 'agent' && inScope(users, user, p ? p.agentId : recordAgentId)

// properties
export const PUBLIC_LISTING: ListingStatus[] = ['Active', 'Pending', 'Sold', 'Rented']
export const MARKETPLACE_LISTING: ListingStatus[] = ['Active', 'Pending']

export function canManageProperty(users: User[], user: User | null, p: Property) {
  if (!user) return false
  if (user.role === 'admin') return true
  if (user.role === 'seller') return p.sellerId === user.id
  if (user.role === 'agent') return inScope(users, user, p.agentId)
  return false
}

export function canViewProperty(users: User[], user: User | null, p: Property) {
  return PUBLIC_LISTING.includes(p.status) || canManageProperty(users, user, p)
}

// next status this user can set on a listing
export function listingTransitions(users: User[], user: User | null, p: Property, requireApproval: boolean): ListingStatus[] {
  if (!user || !canManageProperty(users, user, p)) return []
  if (user.role === 'admin') {
    // pending, sold and rented are set by a deal or lease, not by hand
    const all: ListingStatus[] = ['Draft', 'Under Review', 'Active', 'Rejected']
    return all.filter((s) => s !== p.status)
  }
  const publish: ListingStatus = requireApproval ? 'Under Review' : 'Active'
  switch (p.status) {
    case 'Draft': return [publish]
    case 'Under Review': return ['Draft']
    case 'Rejected': return [publish, 'Draft']
    // pending and sold come from an offer and closing
    // rented comes from a lease
    case 'Active': return ['Draft']
    case 'Pending': return []
    default: return [] // sold / Rented are final for non-admins
  }
}

// offers
const OFFER_FLOW: Record<OfferStatus, OfferStatus[]> = {
  Submitted: ['Under Review', 'Countered', 'Accepted', 'Rejected', 'Withdrawn'],
  'Under Review': ['Countered', 'Accepted', 'Rejected', 'Withdrawn'],
  Countered: ['Accepted', 'Rejected', 'Withdrawn'],
  Accepted: ['Terminated'], // deal can still be cancelled in escrow
  Rejected: [],
  Withdrawn: [],
  Terminated: [],
}
export const canOfferTransition = (from: OfferStatus, to: OfferStatus) => OFFER_FLOW[from].includes(to)
export const OPEN_OFFER: OfferStatus[] = ['Submitted', 'Under Review', 'Countered']

// seller, agent or admin can decide on offers
export function canDecideOffer(users: User[], user: User | null, o: Offer, p: Property | undefined) {
  if (!user) return false
  return user.role === 'admin' || o.sellerId === user.id || agentInScope(users, user, p, o.agentId)
}
export const canViewOffer = (users: User[], user: User | null, o: Offer, p: Property | undefined) => !!user && (o.buyerId === user.id || canDecideOffer(users, user, o, p))

// deals
// agent or admin works on the closing steps
export const canRunDeal = (users: User[], user: User | null, d: Deal, p: Property | undefined) => !!user && (user.role === 'admin' || agentInScope(users, user, p, d.agentId))
export const canViewDeal = (users: User[], user: User | null, d: Deal, p: Property | undefined) => !!user && (d.buyerId === user.id || d.sellerId === user.id || canRunDeal(users, user, d, p))

// rentals
// landlord, assigned agent or admin
export const canManageRental = (users: User[], user: User | null, r: { landlordId: string }, p: Property | undefined) =>
  !!user && (user.role === 'admin' || r.landlordId === user.id || (!!p && agentInScope(users, user, p, '')))

// appointments
const APPT_FLOW: Record<AppointmentStatus, AppointmentStatus[]> = {
  Requested: ['Confirmed', 'Declined', 'Cancelled', 'Rescheduled'],
  Rescheduled: ['Confirmed', 'Declined', 'Cancelled', 'Rescheduled'],
  Confirmed: ['Completed', 'Cancelled', 'Rescheduled'],
  Declined: [],
  Cancelled: [],
  Completed: [],
}
export const canAppointmentTransition = (from: AppointmentStatus, to: AppointmentStatus) => APPT_FLOW[from].includes(to)
export const ACTIVE_APPT: AppointmentStatus[] = ['Requested', 'Confirmed', 'Rescheduled']

export function canHostAppointment(users: User[], user: User | null, a: Appointment, p: Property | undefined) {
  return !!user && (user.role === 'admin' || agentInScope(users, user, p, a.agentId))
}
export function isAppointmentParty(users: User[], user: User | null, a: Appointment, p?: Property) {
  return !!user && (a.buyerId === user.id || p?.sellerId === user.id || canHostAppointment(users, user, a, p))
}
// who can set which appointment status
export function canSetAppointmentStatus(users: User[], user: User | null, a: Appointment, to: AppointmentStatus, p?: Property) {
  if (!canAppointmentTransition(a.status, to)) return false
  if (to === 'Confirmed' || to === 'Declined' || to === 'Completed') return canHostAppointment(users, user, a, p)
  return isAppointmentParty(users, user, a, p) // cancelled / Rescheduled
}

// leads (CRM)
// one step forward at a time, back is fine, closed can only reopen
export function canMoveLead(from: LeadStage, to: LeadStage) {
  if (from === to) return false
  const a = LEAD_STAGES.indexOf(from)
  const b = LEAD_STAGES.indexOf(to)
  if (from === 'Closed') return to === 'Negotiation'
  return b === a + 1 || b < a
}
export const allowedLeadStages = (from: LeadStage) => LEAD_STAGES.filter((s) => s === from || canMoveLead(from, s))
export const canManageLead = (users: User[], user: User | null, l: Lead) => !!user && (user.role === 'admin' || (user.role === 'agent' && inScope(users, user, l.agentId)))

// documents
export const DOC_TYPES: Record<string, string> = {
  'application/pdf': 'PDF', 'text/plain': 'Text', 'image/jpeg': 'JPEG', 'image/png': 'PNG', 'image/webp': 'WebP',
  'application/msword': 'Word', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'Word',
}
export const DOC_EXT = /\.(pdf|txt|jpe?g|png|webp|docx?)$/i
export function validateDocumentFile(file: { name: string; type: string; size: number }, maxMb: number): Result {
  if (!file.size) return fail('The file is empty.')
  if (!DOC_EXT.test(file.name) || (file.type && !DOC_TYPES[file.type])) return fail('Unsupported file type. Allowed: PDF, TXT, JPG, PNG, WebP, DOC, DOCX.')
  if (file.size > maxMb * 1048576) return fail(`File exceeds the ${maxMb} MB limit.`)
  return ok()
}

// needed to check document access
export interface DocCtx { properties: Property[]; offers: Offer[]; appointments: Appointment[]; leaseTenantPropertyIds: string[] }
const LIVE_OFFER: OfferStatus[] = ['Submitted', 'Under Review', 'Countered', 'Accepted']
export function canViewDocument(users: User[], user: User | null, d: DocRecord, ctx: DocCtx) {
  if (!user) return false
  if (user.role === 'admin') return true
  const p = ctx.properties.find((x) => x.id === d.propertyId)
  // agent uploads stay with the property
  if (d.ownerId === user.id) return !(user.role === 'agent' && p) || inScope(users, user, p.agentId)
  if (!d.visibleTo.includes(user.role)) return false
  if (!p) return false
  if (user.role === 'seller') return p.sellerId === user.id
  if (user.role === 'agent') return inScope(users, user, p.agentId)
  // buyers cannot see files of other buyers
  if (users.find((x) => x.id === d.ownerId)?.role === 'buyer') return false
  if (d.category === 'Purchase Agreements') return ctx.offers.some((o) => o.propertyId === p.id && o.buyerId === user.id && o.status === 'Accepted')
  // only documents of their own properties
  return (
    ctx.offers.some((o) => o.propertyId === p.id && o.buyerId === user.id && LIVE_OFFER.includes(o.status)) ||
    ctx.appointments.some((a) => a.propertyId === p.id && a.buyerId === user.id && a.status !== 'Cancelled' && a.status !== 'Declined') ||
    ctx.leaseTenantPropertyIds.includes(p.id)
  )
}
export const canDeleteDocument = (users: User[], user: User | null, d: DocRecord, ctx: DocCtx) => !!user && (user.role === 'admin' || (d.ownerId === user.id && canViewDocument(users, user, d, ctx)))

// admin
export const isAdmin = (user: User | null) => user?.role === 'admin'
export const roleLabel: Record<Role, string> = { buyer: 'Buyer / Tenant', seller: 'Seller / Landlord', agent: 'Agent / Broker', admin: 'Administrator' }
