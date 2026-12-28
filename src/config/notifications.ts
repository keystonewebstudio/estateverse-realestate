import type { NotificationKind, Role } from '@/types'

/**
 * Notification map: every event that can notify somebody, who receives it, why, and which page it opens.
 * The store can only send events listed here, and the dispatcher (`emit` in useStore.ts) enforces for all of them:
 *   • `roles`: a recipient whose role isn't listed is dropped, so a mistake can't reach the wrong kind of user;
 *   • the person who performed the action is never notified about it (except system events);
 *   • one person gets at most one notification per event, even if they hold two roles in it;
 *   • inactive or deleted accounts are skipped;
 *   • the link must be a page the recipient may open;
 *   • `once`: never repeated for the same record · `merge`: updates the existing unread notification instead of adding one.
 */
export interface NotificationRule {
  kind: NotificationKind
  roles: Role[]
  to: string
  why: string
  link: string | Partial<Record<Role, string>>
  once?: boolean
  merge?: boolean
}
const rule = (r: NotificationRule) => r

export const NOTIFICATION_RULES = {
  /* accounts */
  'agent.license_pending': rule({ kind: 'system', roles: ['admin'], to: 'Administrators', why: 'Must verify the license before the agent can work', link: '/dashboard/users?role=agent', once: true }),
  'agent.approved': rule({ kind: 'system', roles: ['agent'], to: 'The agent', why: 'Can start working', link: '/dashboard' }),
  'user.role_changed': rule({ kind: 'system', roles: ['buyer', 'seller', 'agent', 'admin'], to: 'The affected user', why: 'Their pages and permissions changed', link: '/dashboard' }),
  'support.request': rule({ kind: 'message', roles: ['admin'], to: 'Administrators', why: 'Someone used the public contact form and needs an answer', link: '/dashboard/announcements', once: true }),
  'platform.announcement': rule({ kind: 'system', roles: ['buyer', 'seller', 'agent', 'admin'], to: 'The audience the admin chose (not the sender)', why: 'Admin announcement', link: '/dashboard/notifications' }),

  /* agent assignment */
  'assignment.new_agent': rule({ kind: 'system', roles: ['agent'], to: 'Newly assigned agent', why: 'Is now responsible for the property', link: '/dashboard/listings' }),
  'assignment.previous_agent': rule({ kind: 'system', roles: ['agent'], to: 'Previous agent', why: 'No longer responsible; access was removed', link: '/dashboard/listings' }),
  'assignment.seller': rule({ kind: 'system', roles: ['seller'], to: 'Property owner', why: 'Needs to know who represents the property', link: '/dashboard/listings' }),
  'assignment.buyer': rule({ kind: 'system', roles: ['buyer'], to: 'Buyers with an open viewing, offer, deal, application or lease on it', why: 'Their contact person changed', link: '/dashboard/messages' }),
  'assignment.admin': rule({ kind: 'system', roles: ['admin'], to: 'Administrators, only when a broker reassigned', why: 'Admins control assignments', link: '/dashboard/properties' }),

  /* listings */
  'listing.submitted': rule({ kind: 'system', roles: ['admin'], to: 'Administrators', why: 'Must assign an agent and approve', link: '/dashboard/approvals' }),
  'listing.approved': rule({ kind: 'system', roles: ['seller', 'agent'], to: 'Owner; assigned agent', why: 'The property is live', link: '/dashboard/listings' }),
  'listing.rejected': rule({ kind: 'system', roles: ['seller'], to: 'Owner', why: 'Must fix and resubmit', link: '/dashboard/listings' }),
  'listing.status': rule({ kind: 'system', roles: ['seller', 'agent'], to: 'Owner or assigned agent (whoever did not make the change)', why: 'Someone else changed their listing', link: '/dashboard/listings' }),
  'listing.price': rule({ kind: 'price', roles: ['buyer', 'seller', 'agent'], to: 'Buyers who saved it or have an open offer; owner or agent if the other one changed it', why: 'The price affects their decision', link: '/dashboard/listings' }),
  'listing.unavailable': rule({ kind: 'system', roles: ['buyer'], to: 'Buyers whose viewing, offer, application or open house was closed by it', why: 'Their request can no longer go ahead', link: '/dashboard/notifications' }),
  'listing.match': rule({ kind: 'match', roles: ['buyer'], to: 'Buyers with a matching saved search (alerts on) or preferences', why: 'They asked for alerts', link: '/dashboard/recommended', once: true }),
  'recommendation.shared': rule({ kind: 'match', roles: ['buyer'], to: 'The buyer it was made for', why: 'Their agent prepared recommendations', link: '/dashboard/recommended', merge: true }),

  /* inquiries, messages, CRM */
  'inquiry.new': rule({ kind: 'message', roles: ['seller', 'agent'], to: 'Assigned agent and owner', why: 'Either can answer it', link: '/dashboard/inquiries' }),
  'message.new': rule({ kind: 'message', roles: ['buyer', 'seller', 'agent', 'admin'], to: 'The other person in the conversation', why: 'They received a message', link: '/dashboard/messages', merge: true }),
  'lead.new': rule({ kind: 'lead', roles: ['agent'], to: 'The agent who received the lead (not if they added it)', why: 'Must make first contact', link: '/dashboard/leads' }),
  'lead.assigned': rule({ kind: 'lead', roles: ['agent'], to: 'The agent the lead was moved to', why: 'Is now responsible', link: '/dashboard/leads' }),
  'agreement.signed': rule({ kind: 'agreement', roles: ['agent'], to: 'The agent in the agreement', why: 'A buyer is now represented by them', link: '/dashboard/agreements' }),
  'agreement.ended': rule({ kind: 'agreement', roles: ['buyer', 'agent'], to: 'The other party', why: 'Representation ended', link: '/dashboard/agreements' }),

  /* viewings */
  'viewing.requested': rule({ kind: 'appointment', roles: ['agent'], to: 'Assigned agent', why: 'Must confirm or decline', link: '/dashboard/appointments' }),
  'viewing.booked': rule({ kind: 'appointment', roles: ['buyer'], to: 'The buyer, only when someone booked for them', why: 'A visit was booked in their name', link: '/dashboard/appointments' }),
  'viewing.confirmed': rule({ kind: 'appointment', roles: ['buyer', 'seller', 'agent'], to: 'Buyer and owner', why: 'The visit is on: one attends, the other prepares the home', link: '/dashboard/appointments' }),
  'viewing.declined': rule({ kind: 'appointment', roles: ['buyer', 'agent'], to: 'Buyer', why: 'Needs another time', link: '/dashboard/appointments' }),
  'viewing.changed': rule({ kind: 'appointment', roles: ['buyer', 'seller', 'agent'], to: 'The other participants (the owner only if the visit had been confirmed)', why: 'Cancelled or moved', link: '/dashboard/appointments' }),

  /* offers and closing */
  'offer.new': rule({ kind: 'offer', roles: ['seller', 'agent'], to: 'Owner and assigned agent', why: 'Must respond', link: '/dashboard/offers' }),
  'offer.reviewing': rule({ kind: 'offer', roles: ['buyer'], to: 'The buyer', why: 'Progress on their offer', link: '/dashboard/offers' }),
  'offer.countered': rule({ kind: 'counter', roles: ['buyer', 'seller', 'agent'], to: 'The buyer; owner or agent if the other one countered', why: 'The buyer must respond', link: '/dashboard/offers' }),
  'offer.declined': rule({ kind: 'offer', roles: ['buyer', 'seller', 'agent'], to: 'The other parties to that offer', why: 'The offer is closed', link: '/dashboard/offers' }),
  'offer.outbid': rule({ kind: 'offer', roles: ['buyer'], to: 'Buyers whose offer lost', why: 'Another offer was accepted', link: '/dashboard/offers' }),
  'offer.withdrawn': rule({ kind: 'offer', roles: ['seller', 'agent'], to: 'Owner and assigned agent', why: 'No response needed any more', link: '/dashboard/offers' }),
  'deal.opened': rule({ kind: 'deal', roles: ['buyer', 'seller', 'agent'], to: 'The other parties to the deal', why: 'Offer accepted; closing steps start', link: '/dashboard/closings' }),
  'deal.step': rule({ kind: 'deal', roles: ['buyer', 'seller', 'agent'], to: 'The other parties to the deal', why: 'Closing progress', link: '/dashboard/closings', merge: true }),
  'deal.closed': rule({ kind: 'deal', roles: ['buyer', 'seller', 'agent'], to: 'The other parties to the deal', why: 'The sale is complete', link: '/dashboard/closings' }),
  'deal.cancelled': rule({ kind: 'deal', roles: ['buyer', 'seller', 'agent'], to: 'The other parties to the deal', why: 'The sale fell through', link: '/dashboard/closings' }),

  /* rentals */
  'rental.application': rule({ kind: 'rental', roles: ['seller', 'agent'], to: 'Landlord and assigned agent', why: 'Must decide', link: '/dashboard/rentals?tab=applications' }),
  'rental.application_withdrawn': rule({ kind: 'rental', roles: ['seller', 'agent'], to: 'Landlord and assigned agent', why: 'No decision needed any more', link: '/dashboard/rentals?tab=applications' }),
  'rental.approved': rule({ kind: 'rental', roles: ['buyer', 'seller', 'agent'], to: 'Tenant; landlord or agent if the other one decided', why: 'A lease was created', link: { buyer: '/dashboard/my-rental', seller: '/dashboard/rentals', agent: '/dashboard/rentals' } }),
  'rental.declined': rule({ kind: 'rental', roles: ['buyer'], to: 'The applicant', why: 'Their application is closed', link: '/dashboard/my-rental' }),
  'rental.lease_ended': rule({ kind: 'rental', roles: ['buyer', 'seller', 'agent'], to: 'Tenant, landlord and assigned agent (not whoever ended it)', why: 'The home becomes vacant', link: { buyer: '/dashboard/my-rental', seller: '/dashboard/rentals', agent: '/dashboard/rentals' } }),
  'rental.rent_paid': rule({ kind: 'rental', roles: ['buyer', 'seller'], to: 'The other side of the lease', why: 'The ledger changed', link: { buyer: '/dashboard/my-rental', seller: '/dashboard/rentals?tab=rent' } }),
  'rental.rent_late': rule({ kind: 'rental', roles: ['buyer', 'seller'], to: 'Tenant and landlord', why: 'Rent is more than 5 days overdue', link: { buyer: '/dashboard/my-rental', seller: '/dashboard/rentals?tab=rent' }, once: true }),
  'maintenance.new': rule({ kind: 'maintenance', roles: ['seller', 'agent'], to: 'Landlord and assigned agent', why: 'Must arrange the repair', link: '/dashboard/rentals?tab=maintenance' }),
  'maintenance.update': rule({ kind: 'maintenance', roles: ['buyer'], to: 'The tenant who reported it', why: 'Progress on their request', link: '/dashboard/my-rental' }),

  /* open houses */
  'openhouse.scheduled': rule({ kind: 'openhouse', roles: ['buyer', 'seller', 'agent'], to: 'Buyers who saved the home; owner or agent if the other one scheduled it', why: 'They can attend or must prepare', link: '/dashboard/open-houses' }),
  'openhouse.registered': rule({ kind: 'openhouse', roles: ['seller', 'agent'], to: 'Host and assigned agent', why: 'One more visitor to expect', link: '/dashboard/open-houses', merge: true }),
  'openhouse.changed': rule({ kind: 'openhouse', roles: ['buyer', 'seller', 'agent'], to: 'Registered buyers; host, owner and agent if someone else changed it', why: 'Date or time moved', link: '/dashboard/open-houses' }),
  'openhouse.cancelled': rule({ kind: 'openhouse', roles: ['buyer', 'seller', 'agent'], to: 'Registered buyers; host, owner and agent if someone else cancelled it', why: 'The event is off', link: '/dashboard/open-houses' }),

  /* documents */
  'document.uploaded': rule({ kind: 'document', roles: ['admin'], to: 'Administrators', why: 'Must review it', link: '/dashboard/document-review' }),
  'document.reviewed': rule({ kind: 'document', roles: ['buyer', 'seller', 'agent'], to: 'The uploader', why: 'Approved, or must be replaced', link: '/dashboard/documents' }),
  'document.mismatch': rule({ kind: 'document', roles: ['buyer', 'seller', 'agent', 'admin'], to: 'The uploader and administrators', why: 'A compared file does not match: possible tampering', link: { buyer: '/dashboard/documents', seller: '/dashboard/verification', agent: '/dashboard/verification', admin: '/dashboard/security' } }),
} as const

export type NotificationEvent = keyof typeof NOTIFICATION_RULES

/** Actions that deliberately notify nobody (they are in the audit log or visible on the page). */
export const SILENT_EVENTS = [
  'Sign-in, sign-out, profile and password changes', 'Buyer or seller registration', 'Saving, comparing or viewing a home', 'Draft created or edited (no price change)',
  'Viewing marked completed', 'Open house registration cancelled by the buyer', 'Open house attendance marked', 'Lead edited, moved, noted or deleted', 'Reminders', 'Document integrity check that matches',
  'Saved searches', 'User activated or deactivated', 'Broker/team settings', 'System configuration', 'Report exports', 'Rejected agent registration (the reason is shown at sign-in, which is the only page they can reach)',
]
