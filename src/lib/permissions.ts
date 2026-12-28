/**
 * Central authorisation & workflow rules.
 * Every mutating store action checks these functions, so permissions are enforced at the action level,
 * not only by hiding buttons. UI components use the same functions to decide what to render.
 */
import type {
  Appointment, AppointmentStatus, Deal, DocRecord, Lead, LeadStage, ListingStatus, Offer, OfferStatus, Property, Role, User,
} from '@/types'
import { LEAD_STAGES } from '@/types'

export type Result = { ok: true; message?: string; id?: string } | { ok: false; error: string }
export const ok = (message?: string, id?: string): Result => ({ ok: true, message, id })
export const fail = (error: string): Result => ({ ok: false, error })

/* ---------------- agent licensing ---------------- */
/** An agent can work (receive listings, leads, buyer agreements) only once an admin has verified the license. */
export const isWorkingAgent = (u: User | undefined | null) => !!u && u.role === 'agent' && u.active && (u.approval ?? 'approved') === 'approved'

/* ---------------- teams (broker vs agent) ---------------- */
/** Everyone on a broker's team (for display). Being on a team grants no access by itself. */
export const teamAgentIds = (users: User[], broker: User) =>
  broker.isBroker ? [broker.id, ...users.filter((u) => u.role === 'agent' && u.brokerId === broker.id).map((u) => u.id)] : [broker.id]

/**
 * Agent ids whose records `user` may manage. An agent manages ONLY their own assignments.
 * A managing broker is also limited to their own unless an administrator turned on "team access" for that broker.
 */
export function managedAgentIds(users: User[], user: User): string[] | 'all' {
  if (user.role === 'admin') return 'all'
  if (user.role === 'agent') return user.isBroker && user.teamAccess ? teamAgentIds(users, user) : [user.id]
  return []
}
const inScope = (users: User[], user: User, agentId: string) => {
  const s = managedAgentIds(users, user)
  return s === 'all' || (!!agentId && s.includes(agentId))
}
/**
 * Access to a property's records (viewings, offers, deals, open houses, rentals, documents) always follows the agent who is
 * assigned to the property NOW, not the agent id stored on the record. That is what revokes a previous agent on reassignment.
 * The record's own agent id is used only if the property itself was deleted.
 */
const agentInScope = (users: User[], user: User, p: Property | undefined, recordAgentId: string) => user.role === 'agent' && inScope(users, user, p ? p.agentId : recordAgentId)

/* ---------------- properties ---------------- */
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

/** Allowed next listing statuses for this user. Admin approval cannot be bypassed by sellers or agents. */
export function listingTransitions(users: User[], user: User | null, p: Property, requireApproval: boolean): ListingStatus[] {
  if (!user || !canManageProperty(users, user, p)) return []
  if (user.role === 'admin') {
    // Pending, Sold and Rented are results of a deal or a lease; setting them by hand would leave the property without its records.
    const all: ListingStatus[] = ['Draft', 'Under Review', 'Active', 'Rejected']
    return all.filter((s) => s !== p.status)
  }
  const publish: ListingStatus = requireApproval ? 'Under Review' : 'Active'
  switch (p.status) {
    case 'Draft': return [publish]
    case 'Under Review': return ['Draft']
    case 'Rejected': return [publish, 'Draft']
    // Pending (under contract) and Sold come only from an accepted offer and the closing tracker;
    // Rented comes only from a signed lease, as in a real transaction.
    case 'Active': return ['Draft']
    case 'Pending': return []
    default: return [] // Sold / Rented are final for non-admins
  }
}

/* ---------------- offers ---------------- */
const OFFER_FLOW: Record<OfferStatus, OfferStatus[]> = {
  Submitted: ['Under Review', 'Countered', 'Accepted', 'Rejected', 'Withdrawn'],
  'Under Review': ['Countered', 'Accepted', 'Rejected', 'Withdrawn'],
  Countered: ['Accepted', 'Rejected', 'Withdrawn'],
  Accepted: ['Terminated'], // a deal can fall through during escrow (failed contingency)
  Rejected: [],
  Withdrawn: [],
  Terminated: [],
}
export const canOfferTransition = (from: OfferStatus, to: OfferStatus) => OFFER_FLOW[from].includes(to)
export const OPEN_OFFER: OfferStatus[] = ['Submitted', 'Under Review', 'Countered']

/** Seller of the property, its agent (or their broker), or an admin decides on offers. */
export function canDecideOffer(users: User[], user: User | null, o: Offer, p: Property | undefined) {
  if (!user) return false
  return user.role === 'admin' || o.sellerId === user.id || agentInScope(users, user, p, o.agentId)
}
export const canViewOffer = (users: User[], user: User | null, o: Offer, p: Property | undefined) => !!user && (o.buyerId === user.id || canDecideOffer(users, user, o, p))

/* ---------------- deals ---------------- */
/** Works the closing checklist: assigned agent or admin. */
export const canRunDeal = (users: User[], user: User | null, d: Deal, p: Property | undefined) => !!user && (user.role === 'admin' || agentInScope(users, user, p, d.agentId))
export const canViewDeal = (users: User[], user: User | null, d: Deal, p: Property | undefined) => !!user && (d.buyerId === user.id || d.sellerId === user.id || canRunDeal(users, user, d, p))

/* ---------------- rentals ---------------- */
/** Landlord, the agent assigned to the rental, or an admin. */
export const canManageRental = (users: User[], user: User | null, r: { landlordId: string }, p: Property | undefined) =>
  !!user && (user.role === 'admin' || r.landlordId === user.id || (!!p && agentInScope(users, user, p, '')))

/* ---------------- appointments ---------------- */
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
/** Which role may move an appointment into a status. */
export function canSetAppointmentStatus(users: User[], user: User | null, a: Appointment, to: AppointmentStatus, p?: Property) {
  if (!canAppointmentTransition(a.status, to)) return false
  if (to === 'Confirmed' || to === 'Declined' || to === 'Completed') return canHostAppointment(users, user, a, p)
  return isAppointmentParty(users, user, a, p) // Cancelled / Rescheduled
}

/* ---------------- leads (CRM) ---------------- */
/** Forward one stage at a time; back any number of stages; Closed may only be reopened to Negotiation. */
export function canMoveLead(from: LeadStage, to: LeadStage) {
  if (from === to) return false
  const a = LEAD_STAGES.indexOf(from)
  const b = LEAD_STAGES.indexOf(to)
  if (from === 'Closed') return to === 'Negotiation'
  return b === a + 1 || b < a
}
export const allowedLeadStages = (from: LeadStage) => LEAD_STAGES.filter((s) => s === from || canMoveLead(from, s))
export const canManageLead = (users: User[], user: User | null, l: Lead) => !!user && (user.role === 'admin' || (user.role === 'agent' && inScope(users, user, l.agentId)))

/* ---------------- documents ---------------- */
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

/** Context needed to decide buyer document visibility. */
export interface DocCtx { properties: Property[]; offers: Offer[]; appointments: Appointment[]; leaseTenantPropertyIds: string[] }
const LIVE_OFFER: OfferStatus[] = ['Submitted', 'Under Review', 'Countered', 'Accepted']
export function canViewDocument(users: User[], user: User | null, d: DocRecord, ctx: DocCtx) {
  if (!user) return false
  if (user.role === 'admin') return true
  const p = ctx.properties.find((x) => x.id === d.propertyId)
  // a file an agent uploaded for a property stays with the property when the agent is reassigned
  if (d.ownerId === user.id) return !(user.role === 'agent' && p) || inScope(users, user, p.agentId)
  if (!d.visibleTo.includes(user.role)) return false
  if (!p) return false
  if (user.role === 'seller') return p.sellerId === user.id
  if (user.role === 'agent') return inScope(users, user, p.agentId)
  // buyers never see another buyer's files, and a purchase agreement is only for the buyer whose offer was accepted
  if (users.find((x) => x.id === d.ownerId)?.role === 'buyer') return false
  if (d.category === 'Purchase Agreements') return ctx.offers.some((o) => o.propertyId === p.id && o.buyerId === user.id && o.status === 'Accepted')
  // otherwise only documents for properties they're currently transacting on
  return (
    ctx.offers.some((o) => o.propertyId === p.id && o.buyerId === user.id && LIVE_OFFER.includes(o.status)) ||
    ctx.appointments.some((a) => a.propertyId === p.id && a.buyerId === user.id && a.status !== 'Cancelled' && a.status !== 'Declined') ||
    ctx.leaseTenantPropertyIds.includes(p.id)
  )
}
export const canDeleteDocument = (users: User[], user: User | null, d: DocRecord, ctx: DocCtx) => !!user && (user.role === 'admin' || (d.ownerId === user.id && canViewDocument(users, user, d, ctx)))

/* ---------------- admin ---------------- */
export const isAdmin = (user: User | null) => user?.role === 'admin'
export const roleLabel: Record<Role, string> = { buyer: 'Buyer / Tenant', seller: 'Seller / Landlord', agent: 'Agent / Broker', admin: 'Administrator' }
