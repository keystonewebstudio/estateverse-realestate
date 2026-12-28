/**
 * Read-side authorisation. Pages read data through `scopedData` / `useScoped`, so a user is only ever handed the records
 * they may see. Write-side authorisation lives in the store actions; both use the same rules from permissions.ts.
 */
import type {
  Appointment, BuyerAgreement, Deal, DocRecord, FollowUp, Inquiry, Lead, Lease, MaintenanceRequest, Message, Offer, OpenHouse, Property, RentalApplication,
  RentPayment, Thread, User,
} from '@/types'
import {
  canManageLead, canManageProperty, canManageRental, canViewDeal, canViewDocument, canViewOffer, canViewProperty, isAppointmentParty, isWorkingAgent, managedAgentIds, type DocCtx,
} from './permissions'

export interface Db {
  users: User[]; properties: Property[]; leads: Lead[]; appointments: Appointment[]; offers: Offer[]; documents: DocRecord[]; followUps: FollowUp[]; inquiries: Inquiry[]
  leases: Lease[]; rentPayments: RentPayment[]; maintenance: MaintenanceRequest[]; applications: RentalApplication[]; openHouses: OpenHouse[]
  agreements: BuyerAgreement[]; deals: Deal[]; threads: Thread[]; messages: Message[]
}
export type Scoped = Omit<Db, 'users' | 'threads' | 'messages'> & { managedProperties: Property[] }

export const docCtx = (db: Pick<Db, 'properties' | 'offers' | 'appointments' | 'leases'>, user: User | null): DocCtx => ({
  properties: db.properties, offers: db.offers, appointments: db.appointments,
  leaseTenantPropertyIds: db.leases.filter((l) => l.tenantId === user?.id && (l.status === 'Active' || l.status === 'Upcoming')).map((l) => l.propertyId),
})

/** Everything `user` is allowed to read. */
export function scopedData(db: Db, user: User | null): Scoped {
  const byId = new Map(db.properties.map((p) => [p.id, p]))
  const u = db.users
  const manages = (id: string) => { const p = byId.get(id); return !!p && canManageProperty(u, user, p) }
  const agentIds = user ? managedAgentIds(u, user) : []
  const inAgents = (id: string) => agentIds === 'all' || agentIds.includes(id)
  const leases = db.leases.filter((l) => !!user && (l.tenantId === user.id || canManageRental(u, user, l, byId.get(l.propertyId))))
  const leaseIds = new Set(leases.map((l) => l.id))
  const ctx = docCtx(db, user)
  return {
    properties: db.properties.filter((p) => canViewProperty(u, user, p)),
    managedProperties: db.properties.filter((p) => canManageProperty(u, user, p)),
    leads: db.leads.filter((l) => canManageLead(u, user, l)),
    followUps: db.followUps.filter((f) => inAgents(f.agentId)),
    appointments: db.appointments.filter((a) => isAppointmentParty(u, user, a, byId.get(a.propertyId))),
    offers: db.offers.filter((o) => canViewOffer(u, user, o, byId.get(o.propertyId))),
    deals: db.deals.filter((d) => canViewDeal(u, user, d, byId.get(d.propertyId))),
    inquiries: db.inquiries.filter((i) => manages(i.propertyId)),
    leases,
    rentPayments: db.rentPayments.filter((p) => leaseIds.has(p.leaseId)),
    maintenance: db.maintenance.filter((m) => !!user && (m.tenantId === user.id || canManageRental(u, user, m, byId.get(m.propertyId)))),
    applications: db.applications.filter((a) => !!user && (a.applicantId === user.id || canManageRental(u, user, a, byId.get(a.propertyId)))),
    // attendee identities are private: only the listing team gets them; everyone else gets the head count and their own registration
    openHouses: db.openHouses.filter((o) => { const p = byId.get(o.propertyId); return !!p && canViewProperty(u, user, p) })
      .map((o) => (manages(o.propertyId) ? o : { ...o, attended: undefined, attendees: o.attendees.map((id, i) => (id === user?.id ? id : `hidden_${i}`)) })),
    agreements: db.agreements.filter((a) => !!user && (user.role === 'admin' || a.buyerId === user.id || a.agentId === user.id)),
    documents: db.documents.filter((d) => canViewDocument(u, user, d, ctx)),
  }
}

/** Buyers this user already has a business relationship with (and may therefore look up, book for or message). */
export function clientBuyerIds(db: Db, user: User | null): Set<string> {
  const out = new Set<string>()
  if (!user || user.role === 'buyer') return out
  if (user.role === 'admin') { db.users.forEach((x) => x.role === 'buyer' && out.add(x.id)); return out }
  const s = scopedData(db, user)
  s.appointments.forEach((x) => out.add(x.buyerId))
  s.offers.forEach((x) => out.add(x.buyerId))
  s.applications.forEach((x) => out.add(x.applicantId))
  s.leases.forEach((x) => out.add(x.tenantId))
  s.agreements.forEach((x) => out.add(x.buyerId))
  s.inquiries.forEach((x) => x.fromUserId && out.add(x.fromUserId))
  const managed = new Set(s.managedProperties.map((p) => p.id))
  db.openHouses.forEach((o) => managed.has(o.propertyId) && o.attendees.forEach((a) => out.add(a)))
  const emails = new Set(s.leads.map((l) => l.email.toLowerCase()))
  db.users.forEach((x) => x.role === 'buyer' && emails.has(x.email.toLowerCase()) && out.add(x.id))
  return out
}

/** Sellers whose contact details this user may see: the owners of the properties assigned to them. */
export function clientSellerIds(db: Db, user: User | null): Set<string> {
  if (!user) return new Set()
  if (user.role === 'admin') return new Set(db.users.filter((x) => x.role === 'seller').map((x) => x.id))
  if (user.role !== 'agent') return new Set()
  return new Set(db.properties.filter((p) => canManageProperty(db.users, user, p)).map((p) => p.sellerId))
}

/** Who may write to whom. Stops the message box from being a directory of every user on the platform. */
export function canMessage(db: Db, from: User, to: User): boolean {
  if (from.id === to.id || !to.active) return false
  if (from.role === 'admin' || to.role === 'admin') return true
  if (db.threads.some((t) => t.participantIds.includes(from.id) && t.participantIds.includes(to.id))) return true
  if (to.role === 'agent') return isWorkingAgent(to)
  if (from.role === 'agent') return to.role === 'seller' ? clientSellerIds(db, from).has(to.id) : clientBuyerIds(db, from).has(to.id)
  if (from.role === 'seller') return to.role === 'buyer' && clientBuyerIds(db, from).has(to.id)
  // tenant → their landlord (an active application or lease)
  return to.role === 'seller' && (db.leases.some((l) => l.tenantId === from.id && l.landlordId === to.id) || db.applications.some((a) => a.applicantId === from.id && a.landlordId === to.id))
}

/** A seller's identity is private: shown to admins, the seller, the assigned agent, and a buyer/tenant who has a contract with them. */
export function canSeeSeller(db: Db, user: User | null, p: Property) {
  if (!user) return false
  return canManageProperty(db.users, user, p) || db.deals.some((d) => d.propertyId === p.id && d.buyerId === user.id && d.status !== 'Cancelled') || db.leases.some((l) => l.propertyId === p.id && l.tenantId === user.id)
}
