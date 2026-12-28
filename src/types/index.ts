export type Role = 'buyer' | 'seller' | 'agent' | 'admin'

export interface User {
  id: string
  name: string
  email: string
  /** PBKDF2-SHA-256 hash (hex). Plaintext passwords are never stored. */
  passwordHash: string
  passwordSalt: string
  role: Role
  /** Agent/Broker accounts: managing broker (team lead) */
  isBroker?: boolean
  /** Agent accounts: id of the broker whose team they belong to */
  brokerId?: string
  phone: string
  city: string
  state: string
  avatar?: string
  bio?: string
  title?: string
  company?: string
  license?: string
  rating?: number
  dealsClosed?: number
  specialties?: string[]
  /** Agent accounts: state that issued the real-estate license */
  licenseState?: string
  /** Agent accounts: % of the purchase price stated in buyer agreements (negotiable) */
  buyerFeePct?: number
  /** Agent accounts need admin license verification before they can work. Missing = approved (legacy). */
  approval?: 'pending' | 'approved' | 'rejected'
  approvalNote?: string
  /** Managing brokers: may this broker also work on team members' records? Granted per broker by an administrator; off by default. */
  teamAccess?: boolean
  /** Seller accounts: agent the administrator assigned to this seller. New listings go to this agent automatically. */
  assignedAgentId?: string
  active: boolean
  verified: boolean
  createdAt: string
}

export type ListingType = 'sale' | 'rent'
export type PropertyCategory = 'House' | 'Condo' | 'Townhouse' | 'Apartment' | 'Villa' | 'Loft'
export type ListingStatus = 'Active' | 'Pending' | 'Sold' | 'Rented' | 'Draft' | 'Under Review' | 'Rejected'

export interface Property {
  id: string
  title: string
  description: string
  category: PropertyCategory
  listingType: ListingType
  price: number // USD, monthly for rent
  address: string
  city: string
  state: string
  zip: string
  lat: number
  lng: number
  beds: number
  baths: number
  sqft: number
  lotSqft: number
  yearBuilt: number
  garage: number
  amenities: string[]
  hoaFee?: number
  propertyTax: number // annual USD
  images: string[]
  videos?: string[]
  availableFrom: string
  status: ListingStatus
  sellerId: string
  /** Agent assigned by the administrator. Empty string = not assigned yet (no agent has access). */
  agentId: string
  /** Agent the seller asked for. It is only a request: it grants no access until the administrator assigns someone. */
  preferredAgentId?: string
  /** Rental-only terms (listingType 'rent'). */
  rental?: RentalTerms
  featured?: boolean
  createdAt: string
  views: number
  priceHistory?: { price: number; at: string }[]
  rejectionReason?: string
  submittedAt?: string
  /** Federal lead-based paint disclosure (required for homes built before 1978). */
  leadPaint?: LeadPaintDisclosure
}

export interface RentalTerms { deposit: number; leaseMonths: number; petsAllowed: boolean; furnished: boolean; utilitiesIncluded: boolean }

/** One entry per change of a property's agent (assign, reassign, unassign). Never edited or deleted. */
export interface AgentAssignment {
  id: string
  propertyId: string
  propertyTitle: string
  sellerId: string
  fromAgentId?: string
  toAgentId?: string
  byId: string
  byName: string
  at: string
  note?: string
}

export interface SupportRequest { id: string; name: string; email: string; phone: string; topic: string; message: string; at: string; resolved: boolean; resolvedBy?: string }

export interface LeadPaintDisclosure { status: 'none-known' | 'known'; notes?: string; disclosedAt: string }
export const LEAD_PAINT_YEAR = 1978

export const LEAD_STAGES = ['New Lead', 'Contacted', 'Qualified', 'Property Viewing', 'Offer', 'Negotiation', 'Closed'] as const
export type LeadStage = (typeof LEAD_STAGES)[number]
export type Priority = 'Low' | 'Medium' | 'High'

export interface LeadNote { id: string; text: string; at: string; by: string }
export interface Communication { id: string; channel: 'Call' | 'Email' | 'SMS' | 'Meeting'; summary: string; at: string }

export interface Lead {
  id: string
  name: string
  email: string
  phone: string
  source: 'Website' | 'Zillow Referral' | 'Open House' | 'Referral' | 'Social Media' | 'AI Assistant' | 'Walk-in'
  budget: number
  intent: 'Buy' | 'Rent'
  preferredCity: string
  timeline: 'Immediately' | '1-3 months' | '3-6 months' | '6+ months'
  preApproved: boolean
  stage: LeadStage
  priority: Priority
  score: number
  agentId: string
  propertyId?: string
  notes: LeadNote[]
  communications: Communication[]
  createdAt: string
  updatedAt: string
  closedValue?: number
}

export type AppointmentStatus = 'Requested' | 'Confirmed' | 'Rescheduled' | 'Declined' | 'Cancelled' | 'Completed'
export interface Appointment {
  id: string
  propertyId: string
  buyerId: string
  agentId: string
  date: string // YYYY-MM-DD (ISO, displayed as MM/DD/YYYY)
  time: string // HH:mm 24h stored, displayed 12h
  status: AppointmentStatus
  note?: string
  createdAt: string
}

export type OfferStatus = 'Submitted' | 'Under Review' | 'Countered' | 'Accepted' | 'Rejected' | 'Withdrawn' | 'Terminated'
export interface OfferEvent { id: string; at: string; by: string; action: string; amount?: number; message?: string }
export interface Offer {
  id: string
  propertyId: string
  buyerId: string
  sellerId: string
  agentId: string
  amount: number
  counterAmount?: number
  message: string
  terms?: OfferTerms
  status: OfferStatus
  history: OfferEvent[]
  createdAt: string
  updatedAt: string
}

export type Financing = 'Cash' | 'Conventional' | 'FHA' | 'VA'
export interface OfferTerms {
  earnestMoney: number
  financing: Financing
  downPaymentPct: number
  inspectionContingency: boolean
  appraisalContingency: boolean
  financingContingency: boolean
  /** days after acceptance to complete inspection / remove contingencies */
  contingencyDays: number
  closingDate: string
  leadPaintAcknowledged?: boolean
}

/** Written buyer agreement required before touring (NAR settlement practice, Aug 17 2024). */
export interface BuyerAgreement {
  id: string
  buyerId: string
  agentId: string
  kind: 'Non-exclusive touring agreement'
  feePct: number
  signedName: string
  signedAt: string
  expiresAt: string
  status: 'Active' | 'Ended'
}

export type DealStepKey = 'earnest' | 'inspection' | 'appraisal' | 'loan' | 'title' | 'walkthrough' | 'closing'
export interface DealStep { key: DealStepKey; label: string; dueDate: string; status: 'Pending' | 'Done' | 'Failed'; doneAt?: string; by?: string; note?: string; contingency?: boolean }
/** Purchase transaction from accepted offer to closing (escrow period). */
export interface Deal {
  id: string
  offerId: string
  propertyId: string
  buyerId: string
  sellerId: string
  agentId: string
  price: number
  terms: OfferTerms
  acceptedAt: string
  steps: DealStep[]
  status: 'Under Contract' | 'Closed' | 'Cancelled'
  closedAt?: string
  cancelReason?: string
  earnestRefunded?: boolean
}

export type DocCategory = 'Deeds' | 'Ownership Documents' | 'Inspection Reports' | 'Purchase Agreements' | 'Tax Documents' | 'Disclosures'
export type VerifyStatus = 'Registered' | 'Verified' | 'Changed' | 'Not Verified'
export interface VerificationEvent { id: string; at: string; by: string; result: VerifyStatus; hash: string }
export interface DocRecord {
  id: string
  name: string
  category: DocCategory
  propertyId?: string
  ownerId: string
  visibleTo: Role[]
  size: number
  mime: string
  hash: string
  uploadedAt: string
  status: VerifyStatus
  dataUrl?: string // small files only, for preview/download
  textContent?: string
  simulatedTx: string
  simulatedBlock: number
  history: VerificationEvent[]
  reviewStatus: DocReviewStatus
  reviewNote?: string
  reviewedBy?: string
}
export type DocReviewStatus = 'Pending Review' | 'Approved' | 'Rejected'

export type NotificationKind = 'match' | 'lead' | 'appointment' | 'offer' | 'counter' | 'message' | 'document' | 'followup' | 'system' | 'rental' | 'maintenance' | 'openhouse' | 'price' | 'deal' | 'agreement'
export interface Notification {
  id: string
  userId: string
  kind: NotificationKind
  title: string
  body: string
  link?: string
  read: boolean
  at: string
  /** Event name from config/notifications.ts, the record it is about, and the property (if any). */
  event?: string
  ref?: string
  propertyId?: string
}

export interface FollowUp {
  id: string
  leadId?: string
  agentId: string
  title: string
  channel: 'Call' | 'Email' | 'SMS' | 'Meeting'
  dueDate: string
  dueTime: string
  done: boolean
  createdBy: 'manual' | 'Follow-Up Agent'
  message?: string
}

export type AgentKey = 'search' | 'qualification' | 'valuation' | 'appointment' | 'followup' | 'document' | 'recommendation' | 'broker'
export interface AgentRun {
  id: string
  agent: AgentKey
  userId: string
  input: string
  summary: string
  durationMs: number
  at: string
  success: boolean
}

export interface AuditLog {
  id: string
  at: string
  actorId: string
  actorName: string
  action: string
  target: string
  category: 'auth' | 'property' | 'offer' | 'appointment' | 'document' | 'admin' | 'ai' | 'crm' | 'rental' | 'message' | 'deal'
  severity: 'info' | 'warning' | 'critical'
}

export interface LoginEvent { id: string; userId: string; at: string; device: string; location: string; success: boolean }

export interface Inquiry { id: string; propertyId: string; fromName: string; fromEmail: string; fromUserId?: string; fromPhone?: string; message: string; at: string; replied: boolean; repliedBy?: string; repliedAt?: string }

export interface SystemConfig {
  allowRegistrations: boolean
  requireListingApproval: boolean
  maintenanceBanner: boolean
  aiAgentsEnabled: boolean
  maxUploadMb: number
  demoLatencyMs: number
}

export interface ChatMessage { id: string; role: 'user' | 'assistant'; text: string; at: string; propertyIds?: string[]; links?: { label: string; to: string }[]; agent?: string }

/* ---------------- Rentals ---------------- */
export type LeaseStatus = 'Active' | 'Upcoming' | 'Ended' | 'Terminated'
export interface Lease {
  id: string
  propertyId: string
  landlordId: string
  tenantId: string
  startDate: string
  endDate: string
  monthlyRent: number
  deposit: number
  dueDay: number
  status: LeaseStatus
  createdAt: string
}
export type RentStatus = 'Paid' | 'Due' | 'Late'
export interface RentPayment { id: string; leaseId: string; period: string; amount: number; dueDate: string; paidDate?: string; method?: string; status: RentStatus }

export type MaintenanceStatus = 'Open' | 'In Progress' | 'Resolved'
export interface MaintenanceRequest {
  id: string
  leaseId: string
  propertyId: string
  tenantId: string
  landlordId: string
  title: string
  description: string
  category: 'Plumbing' | 'Electrical' | 'HVAC' | 'Appliance' | 'Structural' | 'Pest Control' | 'Other'
  priority: 'Low' | 'Medium' | 'Urgent'
  status: MaintenanceStatus
  createdAt: string
  updates: { id: string; at: string; by: string; status: MaintenanceStatus; note: string }[]
}

export type ApplicationStatus = 'Submitted' | 'Approved' | 'Declined' | 'Withdrawn'
export interface RentalApplication {
  id: string
  propertyId: string
  applicantId: string
  landlordId: string
  monthlyIncome: number
  moveInDate: string
  occupants: number
  hasPets: boolean
  employer: string
  message: string
  status: ApplicationStatus
  createdAt: string
  decidedAt?: string
  leaseId?: string
}

/* ---------------- Open houses ---------------- */
export interface OpenHouse {
  id: string
  propertyId: string
  hostId: string
  date: string
  start: string
  end: string
  capacity: number
  attendees: string[]
  /** Registered buyers the host marked as present (on or after the event date). */
  attended?: string[]
  notes: string
  cancelled: boolean
  createdAt: string
}

/* ---------------- Messages ---------------- */
export interface Message { id: string; threadId: string; fromId: string; text: string; at: string; readBy: string[] }
export interface Thread { id: string; propertyId?: string; participantIds: string[]; subject: string; createdAt: string; updatedAt: string }

/* ---------------- Search ---------------- */
export interface SavedSearch { id: string; userId: string; name: string; params: Record<string, string>; createdAt: string; alerts: boolean }
export interface SearchHistoryEntry { id: string; userId: string; query: string; kind: 'marketplace' | 'ai'; resultCount: number; at: string }
