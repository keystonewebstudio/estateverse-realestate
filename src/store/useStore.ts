import { create } from 'zustand'
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware'
import { toast } from 'sonner'
import type {
  AgentRun, Appointment, AppointmentStatus, AuditLog, ChatMessage, DocRecord, DocReviewStatus, FollowUp, Inquiry, Lead, LeadStage, Lease, LoginEvent,
  MaintenanceRequest, MaintenanceStatus, Message, Notification, Offer, OpenHouse, Property, RentalApplication, RentPayment, Role,
  SavedSearch, SearchHistoryEntry, SystemConfig, Thread, User, VerifyStatus, ListingStatus, BuyerAgreement, Deal, DealStep, DealStepKey, OfferTerms,
  AgentAssignment, SupportRequest,
} from '@/types'
import { LEAD_PAINT_YEAR, LEAD_STAGES } from '@/types'
import { initialConfig, initialUsers, starterListings } from '@/data/initial'
import {
  seedApplications, seedAppointments, seedAuditLogs, seedConfig, seedDocTexts, seedFollowUps, seedInquiries, seedLeads, seedLeases, seedLogins, seedMaintenance,
  seedMessages, seedNotifications, seedOffers, seedOpenHouses, seedProperties, seedRentPayments, seedSavedSearches, seedThreads, seedUsers,
} from '@/data/seed'
import { addDays, isoDate, uid } from '@/lib/utils'
import { generateSalt, hashPassword, sha256Text, simulatedTxFromHash, verifyPassword } from '@/lib/crypto'
import {
  ACTIVE_APPT, DOC_EXT, DOC_TYPES, OPEN_OFFER, canDecideOffer, canDeleteDocument, canHostAppointment, canManageLead, canManageProperty, canManageRental, canMoveLead,
  canOfferTransition, canRunDeal, canSetAppointmentStatus, canViewDocument, canViewProperty, fail, isAppointmentParty, isWorkingAgent, listingTransitions, managedAgentIds, ok,
  roleLabel, teamAgentIds, type Result,
} from '@/lib/permissions'
import { canMessage, clientBuyerIds, docCtx } from '@/lib/scope'
import { NOTIFICATION_RULES, type NotificationEvent, type NotificationRule } from '@/config/notifications'
import { canAccessPath } from '@/config/access'

export type { Result }
export const STORAGE_KEY = 'estateverse-v3'

/**
 * localStorage wrapper: a full quota (≈5 MB, usually from large photos) must not crash the action that
 * triggered the save. The in-memory state still updates, and the user is told clearly that it won't survive a reload.
 */
let lastQuotaWarning = 0
export const safeLocalStorage: StateStorage = {
  getItem: (k) => { try { return localStorage.getItem(k) } catch { return null } },
  removeItem: (k) => { try { localStorage.removeItem(k) } catch { /* storage unavailable */ } },
  setItem: (k, v) => {
    try {
      localStorage.setItem(k, v)
    } catch (e) {
      const quota = e instanceof DOMException && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED')
      if (Date.now() - lastQuotaWarning > 8000) {
        lastQuotaWarning = Date.now()
        toast.error(quota ? 'Browser storage is full; this change was not saved' : 'Could not save to browser storage', {
          description: quota ? 'It will be lost on reload. Remove some large listing photos or documents, or use Reset demo.' : 'Your browser blocked localStorage; changes will be lost on reload.',
          duration: 10000,
        })
      }
    }
  },
}
// Remove data from earlier demo releases (they shipped sample users and listings; v3 starts clean).
try { ['estateverse-demo-v1', 'estateverse-demo-v2'].forEach((k) => localStorage.removeItem(k)) } catch { /* storage unavailable */ }
export const SESSION_HOURS = 8
export const TIME_SLOTS = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00']

type Prefs = { budget: number; city: string; category: string; beds: number; baths: number; amenities: string[]; listingType: 'sale' | 'rent' }

interface Data {
  users: User[]
  properties: Property[]
  leads: Lead[]
  appointments: Appointment[]
  offers: Offer[]
  documents: DocRecord[]
  notifications: Notification[]
  followUps: FollowUp[]
  inquiries: Inquiry[]
  agentRuns: AgentRun[]
  auditLogs: AuditLog[]
  logins: LoginEvent[]
  leases: Lease[]
  rentPayments: RentPayment[]
  maintenance: MaintenanceRequest[]
  applications: RentalApplication[]
  openHouses: OpenHouse[]
  threads: Thread[]
  messages: Message[]
  savedSearches: SavedSearch[]
  searchHistory: SearchHistoryEntry[]
  agreements: BuyerAgreement[]
  deals: Deal[]
  /** History of every agent assignment change. */
  assignments: AgentAssignment[]
  supportRequests: SupportRequest[]
  saved: Record<string, string[]>
  recent: Record<string, string[]>
  compare: string[]
  chats: Record<string, ChatMessage[]>
  config: SystemConfig
  preferences: Record<string, Prefs>
}

/** `agentId` is accepted for convenience but only as a request (preferred agent). Only an administrator assigns agents. */
type NewProperty = Omit<Property, 'id' | 'createdAt' | 'views' | 'status' | 'priceHistory' | 'submittedAt' | 'rejectionReason' | 'agentId'> & { agentId?: string }
type RegisterInput = Pick<User, 'name' | 'email' | 'role' | 'phone' | 'city' | 'state'> & { password: string; license?: string; licenseState?: string }
type ProfilePatch = Partial<Pick<User, 'name' | 'phone' | 'city' | 'state' | 'bio' | 'title' | 'avatar' | 'buyerFeePct' | 'specialties'>>

interface State extends Data {
  currentUserId: string | null
  sessionExpiresAt: string | null
  theme: 'light' | 'dark'
  seededDocs: boolean

  // session
  login: (email: string, password: string) => Promise<Result>
  quickLogin: (email: string) => Result
  logout: (reason?: string) => void
  validateSession: () => Result
  touchSession: () => void
  register: (u: RegisterInput) => Promise<Result>
  /** Creates a one-time code and returns it in `message` for the on-screen simulated inbox. */
  requestCode: (email: string, purpose: 'verify' | 'reset') => Result
  checkCode: (email: string, purpose: 'verify' | 'reset', code: string) => Result
  verifyUser: (id: string, code: string) => Result
  resetPassword: (email: string, password: string, code: string) => Promise<Result>
  changePassword: (current: string, next: string) => Promise<Result>
  updateProfile: (patch: ProfilePatch) => Result
  toggleTheme: () => void

  // properties
  addProperty: (p: NewProperty, mode: 'draft' | 'submit') => Result
  updateProperty: (id: string, patch: Partial<NewProperty>) => Result
  deleteProperty: (id: string) => Result
  setPropertyStatus: (id: string, status: ListingStatus, reason?: string) => Result
  /** Assign, reassign or (null, only while not live) unassign the property's agent. */
  reassignPropertyAgent: (id: string, agentId: string | null, note?: string) => Result
  /** Admin: assign an agent to a seller. Applies to new listings and, optionally, to all their current ones. */
  assignAgentToSeller: (sellerId: string, agentId: string | null, includeExisting: boolean) => Result
  /** Admin: assign the agent (if needed) and publish in one step. */
  approveListing: (id: string, agentId?: string) => Result
  viewProperty: (id: string) => void
  toggleSaved: (id: string) => boolean
  toggleCompare: (id: string) => Result
  clearCompare: () => void

  // inquiries & messages
  addInquiry: (i: Omit<Inquiry, 'id' | 'at' | 'replied'>) => Result
  replyInquiry: (id: string, text: string) => Result
  startThread: (otherUserId: string, subject: string, text: string, propertyId?: string) => Result
  sendMessage: (threadId: string, text: string) => Result
  markThreadRead: (threadId: string) => void

  // leads
  addLead: (l: Omit<Lead, 'id' | 'notes' | 'communications' | 'createdAt' | 'updatedAt'>) => Result
  updateLead: (id: string, patch: Partial<Omit<Lead, 'stage' | 'agentId' | 'id'>>) => Result
  deleteLead: (id: string) => Result
  moveLead: (id: string, stage: LeadStage) => Result
  reassignLead: (id: string, agentId: string) => Result
  addLeadNote: (id: string, text: string) => Result
  addCommunication: (id: string, channel: Lead['communications'][number]['channel'], summary: string) => Result

  // appointments
  requestAppointment: (a: Omit<Appointment, 'id' | 'status' | 'createdAt'>) => Result
  setAppointmentStatus: (id: string, status: AppointmentStatus) => Result
  rescheduleAppointment: (id: string, date: string, time: string) => Result
  isSlotTaken: (agentId: string, date: string, time: string, ignoreId?: string) => boolean

  // offers
  submitOffer: (propertyId: string, amount: number, message: string, terms: OfferTerms) => Result
  reviewOffer: (id: string) => Result
  acceptOffer: (id: string) => Result
  rejectOffer: (id: string, message?: string) => Result
  counterOffer: (id: string, amount: number, message: string) => Result
  buyerRespondCounter: (id: string, accept: boolean) => Result
  withdrawOffer: (id: string) => Result

  // buyer agreements & closing (escrow) tracker
  signBuyerAgreement: (agentId: string, signedName: string) => Result
  endBuyerAgreement: (id: string) => Result
  activeAgreement: (buyerId: string, agentId: string) => BuyerAgreement | undefined
  completeDealStep: (dealId: string, key: DealStepKey, note?: string) => Result
  failDealStep: (dealId: string, key: DealStepKey, note: string) => Result
  cancelDeal: (dealId: string, reason: string) => Result

  // documents
  addDocument: (d: Omit<DocRecord, 'id' | 'uploadedAt' | 'status' | 'simulatedTx' | 'simulatedBlock' | 'history' | 'reviewStatus'>) => Result
  reviewDocument: (id: string, status: Exclude<DocReviewStatus, 'Pending Review'>, note?: string) => Result
  recordVerification: (id: string, newHash: string, demo?: boolean) => VerifyStatus
  deleteDocument: (id: string) => Result
  ensureSeedDocs: () => Promise<void>

  // notifications
  /** Share recommendations with a buyer. Every other notification is sent by the action that causes it. */
  shareRecommendations: (buyerId: string, title: string, body: string) => Result
  broadcast: (target: Role | 'all', title: string, body: string) => Result
  markRead: (id: string) => void
  markAllRead: () => void
  deleteNotification: (id: string) => void

  // follow-ups
  addFollowUp: (f: Omit<FollowUp, 'id' | 'done'>) => Result
  toggleFollowUp: (id: string) => Result
  deleteFollowUp: (id: string) => Result

  // rentals
  submitApplication: (a: Omit<RentalApplication, 'id' | 'applicantId' | 'landlordId' | 'status' | 'createdAt'>) => Result
  decideApplication: (id: string, approve: boolean) => Result
  withdrawApplication: (id: string) => Result
  createLease: (l: Omit<Lease, 'id' | 'landlordId' | 'status' | 'createdAt'>) => Result
  endLease: (id: string) => Result
  recordRentPayment: (paymentId: string, method: string) => Result
  syncRentSchedule: () => void
  createMaintenance: (m: Pick<MaintenanceRequest, 'title' | 'description' | 'category' | 'priority'>) => Result
  updateMaintenance: (id: string, status: MaintenanceStatus, note: string) => Result

  // open houses
  createOpenHouse: (o: Omit<OpenHouse, 'id' | 'hostId' | 'attendees' | 'attended' | 'cancelled' | 'createdAt'>) => Result
  rescheduleOpenHouse: (id: string, patch: Pick<OpenHouse, 'date' | 'start' | 'end' | 'capacity' | 'notes'>) => Result
  markAttendance: (id: string, buyerId: string, present: boolean) => Result
  registerOpenHouse: (id: string) => Result
  unregisterOpenHouse: (id: string) => Result
  cancelOpenHouse: (id: string) => Result

  // search
  saveSearch: (name: string, params: Record<string, string>) => Result
  deleteSearch: (id: string) => void
  toggleSearchAlerts: (id: string) => void
  addSearchHistory: (query: string, kind: SearchHistoryEntry['kind'], resultCount: number) => void
  clearSearchHistory: () => void

  // AI
  addAgentRun: (r: Omit<AgentRun, 'id' | 'at' | 'userId'>) => void
  pushChat: (m: ChatMessage) => void
  clearChat: () => void
  setPreferences: (p: Prefs) => void

  // admin
  decideAgent: (id: string, approve: boolean, note?: string) => Result
  importStarterListings: (sellerId: string, agentId: string) => Result
  toggleUserActive: (id: string) => Result
  setUserRole: (id: string, role: Role) => Result
  setBroker: (id: string, isBroker: boolean) => Result
  setTeamAccess: (id: string, on: boolean) => Result
  assignAgentToBroker: (agentId: string, brokerId: string | null) => Result
  updateConfig: (patch: Partial<SystemConfig>) => Result
  audit: (action: string, target: string, category: AuditLog['category'], severity?: AuditLog['severity']) => void
  submitSupportRequest: (r: Pick<SupportRequest, 'name' | 'email' | 'phone' | 'topic' | 'message'>) => Result
  resolveSupportRequest: (id: string) => Result
  resetDemo: () => Result
}

/* ---------------- helpers ---------------- */
const now = () => new Date().toISOString()
const today = () => isoDate(new Date())
const sessionEnd = () => new Date(Date.now() + SESSION_HOURS * 3600_000).toISOString()
const fmt$ = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`
const deviceString = () => {
  if (typeof navigator === 'undefined') return 'Unknown device'
  const ua = navigator.userAgent
  const b = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser'
  const os = /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'macOS' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Linux/.test(ua) ? 'Linux' : 'Unknown OS'
  return `${b} · ${os}`
}

/* ---------------- offer terms (US purchase contract basics) ---------------- */
export function defaultTerms(price: number, closingInDays = 35): OfferTerms {
  return {
    earnestMoney: Math.round((price * 0.02) / 100) * 100, financing: 'Conventional', downPaymentPct: 20, inspectionContingency: true, appraisalContingency: true,
    financingContingency: true, contingencyDays: 10, closingDate: isoDate(addDays(closingInDays)),
  }
}
export function validateTerms(t: OfferTerms | undefined, amount: number, p: Pick<Property, 'yearBuilt'>) {
  if (!t) return 'Add the offer terms (earnest money, financing and closing date).'
  if (!(t.earnestMoney >= amount * 0.005)) return 'Earnest money should be at least 0.5% of the offer (typically 1–3%).'
  if (t.earnestMoney > amount * 0.1) return 'Earnest money above 10% of the offer is unusual; please check the amount.'
  if (!['Cash', 'Conventional', 'FHA', 'VA'].includes(t.financing)) return 'Choose how the purchase is financed.'
  const minDown = t.financing === 'Cash' ? 100 : t.financing === 'FHA' ? 3.5 : t.financing === 'VA' ? 0 : 3
  if (t.financing !== 'Cash' && (t.downPaymentPct < minDown || t.downPaymentPct > 100)) return `${t.financing} loans need a down payment of at least ${minDown}%.`
  if (t.financing === 'Cash' && t.financingContingency) return 'Cash offers do not use a financing contingency.'
  if (t.contingencyDays < 3 || t.contingencyDays > 30) return 'Contingency period must be 3 to 30 days.'
  if (!t.closingDate) return 'Choose a target closing date.'
  const days = (new Date(t.closingDate + 'T12:00').getTime() - Date.now()) / 86400000
  if (days < (t.financing === 'Cash' ? 7 : 21)) return t.financing === 'Cash' ? 'Cash closings need at least 7 days.' : 'Financed closings usually need at least 21 days (30–45 is typical).'
  if (days > 120) return 'Closing date must be within 120 days.'
  if (p.yearBuilt < LEAD_PAINT_YEAR && !t.leadPaintAcknowledged) return `This home was built before ${LEAD_PAINT_YEAR}. Confirm you received the lead-based paint disclosure and the EPA pamphlet.`
  return null
}
export function describeTerms(t: OfferTerms) {
  const c = [t.inspectionContingency && 'inspection', t.appraisalContingency && 'appraisal', t.financingContingency && 'financing'].filter(Boolean).join(', ')
  return `${t.financing}${t.financing !== 'Cash' ? ` (${t.downPaymentPct}% down)` : ''}, EMD $${t.earnestMoney.toLocaleString('en-US')}, ${c ? `${c} contingencies (${t.contingencyDays} days)` : 'no contingencies'}, closing ${t.closingDate}`
}

/** Federal rule: homes built before 1978 need a lead-based paint disclosure before they are marketed/contracted. */
export function leadPaintError(p: Pick<Property, 'yearBuilt' | 'leadPaint'>) {
  if (p.yearBuilt < LEAD_PAINT_YEAR && !p.leadPaint) return `Homes built before ${LEAD_PAINT_YEAR} need a lead-based paint disclosure (federal requirement). Complete the disclosure section.`
  if (p.leadPaint?.status === 'known' && !(p.leadPaint.notes ?? '').trim()) return 'Describe the known lead-based paint or hazards in the disclosure.'
  return null
}

/** Server-side style validation: the listing form checks the same things, but the store must not trust the caller. */
export function listingError(p: Partial<Property>): string | null {
  if (!p.title || p.title.trim().length < 6 || p.title.length > 80) return 'Title must be 6 to 80 characters.'
  if (!p.description || p.description.trim().length < 40) return 'Describe the property in at least 40 characters.'
  if (p.listingType !== 'sale' && p.listingType !== 'rent') return 'Choose whether the property is for sale or for rent.'
  if (!['House', 'Condo', 'Townhouse', 'Apartment', 'Villa', 'Loft'].includes(p.category ?? '')) return 'Choose a property type.'
  const price = p.price ?? NaN
  if (p.listingType === 'rent' ? !(price >= 100 && price <= 100_000) : !(price >= 10_000 && price <= 200_000_000)) return p.listingType === 'rent' ? 'Monthly rent must be between $100 and $100,000.' : 'Sale price must be between $10,000 and $200,000,000.'
  if (!p.address || p.address.trim().length < 5 || !p.city || p.city.trim().length < 2) return 'Enter the street address and city.'
  if (!/^[A-Z]{2}$/.test(p.state ?? '') || !/^\d{5}$/.test(p.zip ?? '')) return 'Enter a 2-letter state and a 5-digit ZIP code.'
  const within = (n: number | undefined, a: number, b: number) => n !== undefined && Number.isFinite(n) && n >= a && n <= b
  if (!within(p.beds, 0, 20) || !within(p.baths, 0.5, 20) || !within(p.sqft, 200, 50_000)) return 'Check the bedrooms, bathrooms and living area.'
  if (!within(p.yearBuilt, 1800, new Date().getFullYear() + 2)) return 'Check the year built.'
  if (p.videos?.some((v) => !/^https?:\/\//i.test(v))) return 'The video tour must be an http(s) link.'
  if (p.images?.some((v) => !/^(https?:\/\/|data:image\/)/i.test(v))) return 'Only image files can be used as listing photos.'
  if (p.listingType === 'rent' && p.rental) {
    if (!within(p.rental.deposit, 0, 500_000)) return 'Enter a valid security deposit.'
    if (!Number.isInteger(p.rental.leaseMonths) || !within(p.rental.leaseMonths, 1, 36)) return 'Lease term must be 1 to 36 months.'
  }
  return null
}

const minutes = (t: string) => (/^\d{2}:\d{2}$/.test(t) ? +t.slice(0, 2) * 60 + +t.slice(3) : NaN)
export function openHouseError(o: Pick<OpenHouse, 'date' | 'start' | 'end' | 'capacity'>): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(o.date) || o.date <= today()) return 'Choose a future date.'
  const a = minutes(o.start), b = minutes(o.end)
  if (!(b > a)) return 'End time must be after the start time.'
  if (a < 8 * 60 || b > 20 * 60) return 'Open houses must run between 8:00 AM and 8:00 PM.'
  if (b - a < 30 || b - a > 6 * 60) return 'Open houses must last between 30 minutes and 6 hours.'
  if (!Number.isInteger(o.capacity) || o.capacity < 1 || o.capacity > 200) return 'Capacity must be a whole number between 1 and 200.'
  return null
}
/** Has the event finished (its date is past, or it is today and the end time has gone by)? */
export const openHouseOver = (o: Pick<OpenHouse, 'date' | 'end'>, at = new Date()) => o.date < isoDate(at) || (o.date === isoDate(at) && minutes(o.end) <= at.getHours() * 60 + at.getMinutes())

/* One-time codes live in memory only (never in localStorage): 10-minute expiry, 5 attempts. */
const codes = new Map<string, { code: string; expires: number; tries: number }>()
const LOGIN_LIMIT = { failures: 5, minutes: 10 }

/** Builds the monthly rent ledger for a lease from its start month through the current month. */
export function buildRentSchedule(lease: Lease, existing: RentPayment[], asOf = new Date()): RentPayment[] {
  if (lease.status === 'Terminated' || lease.status === 'Upcoming') return existing.filter((p) => p.leaseId === lease.id)
  const out: RentPayment[] = []
  const start = new Date(lease.startDate + 'T12:00')
  const end = new Date(lease.endDate + 'T12:00')
  const cursor = new Date(start.getFullYear(), start.getMonth(), 1, 12)
  while (cursor <= asOf && cursor <= end) {
    const dueDay = new Date(cursor.getFullYear(), cursor.getMonth(), Math.min(lease.dueDay, 28), 12)
    const due = dueDay < start ? start : dueDay // first month: rent can't fall due before the lease starts
    const period = cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    const prev = existing.find((p) => p.leaseId === lease.id && p.period === period)
    if (prev) {
      const late = prev.status !== 'Paid' && asOf.getTime() > new Date(prev.dueDate + 'T23:59').getTime() + 5 * 86400000
      out.push({ ...prev, status: prev.status === 'Paid' ? 'Paid' : late ? 'Late' : 'Due' })
    } else {
      const late = asOf.getTime() > due.getTime() + 5 * 86400000
      out.push({ id: uid('rp'), leaseId: lease.id, period, amount: lease.monthlyRent, dueDate: isoDate(due), status: late ? 'Late' : 'Due' })
    }
    cursor.setMonth(cursor.getMonth() + 1)
  }
  return out
}

/** Clean start: one administrator, no other data (see src/data/initial.ts). */
const initialData = (): Data => ({
  users: initialUsers(), properties: [], leads: [], appointments: [], offers: [], documents: [], notifications: [], followUps: [], inquiries: [],
  agentRuns: [], auditLogs: [], logins: [], leases: [], rentPayments: [], maintenance: [], applications: [], openHouses: [], threads: [], messages: [],
  savedSearches: [], searchHistory: [], agreements: [], deals: [], assignments: [], supportRequests: [], saved: {}, recent: {}, compare: [], chats: {}, config: { ...initialConfig }, preferences: {},
})

/**
 * Rich sample dataset used ONLY by the automated test-suite (tests/unit) to exercise every workflow quickly.
 * It is never loaded by the application itself.
 */
export const testFixtureData = (): Data => {
  const leases = structuredClone(seedLeases)
  let rent = structuredClone(seedRentPayments)
  rent = leases.flatMap((l) => buildRentSchedule(l, rent))
  return {
    users: structuredClone(seedUsers),
    properties: structuredClone(seedProperties),
    leads: structuredClone(seedLeads),
    appointments: structuredClone(seedAppointments),
    offers: structuredClone(seedOffers),
    documents: [],
    notifications: structuredClone(seedNotifications),
    followUps: structuredClone(seedFollowUps),
    inquiries: structuredClone(seedInquiries),
    agentRuns: [],
    auditLogs: structuredClone(seedAuditLogs),
    logins: structuredClone(seedLogins),
    leases,
    rentPayments: rent,
    maintenance: structuredClone(seedMaintenance),
    applications: structuredClone(seedApplications),
    openHouses: structuredClone(seedOpenHouses),
    threads: structuredClone(seedThreads),
    messages: structuredClone(seedMessages),
    savedSearches: structuredClone(seedSavedSearches),
    searchHistory: [],
    agreements: [],
    deals: [],
    assignments: [],
    supportRequests: [],
    saved: { u_buyer: ['p_001', 'p_004', 'p_023'] },
    recent: { u_buyer: ['p_001', 'p_002', 'p_030', 'p_004'] },
    compare: [],
    chats: {},
    config: { ...seedConfig },
    preferences: {
      u_buyer: { budget: 800000, city: 'Miami', category: 'House', beds: 3, baths: 2, amenities: ['Swimming Pool', 'Garage'], listingType: 'sale' },
    },
  }
}

/** Does a property match saved-search params? (shared with the marketplace filter keys) */
export function matchesSearchParams(p: Property, q: Record<string, string>) {
  if (q.city && p.city !== q.city) return false
  if (q.listingType && p.listingType !== q.listingType) return false
  if (q.category && p.category !== q.category) return false
  if (q.state && p.state !== q.state) return false
  if (q.max && p.price > +q.max) return false
  if (q.min && p.price < +q.min) return false
  if (q.beds && p.beds < +q.beds) return false
  if (q.baths && p.baths < +q.baths) return false
  if (q.sqft && p.sqft < +q.sqft) return false
  if (q.zip && !p.zip.startsWith(q.zip)) return false
  if (q.garage && p.garage < 1) return false
  if (q.yearMin && p.yearBuilt < +q.yearMin) return false
  if (q.amenities && !q.amenities.split('|').every((a) => p.amenities.includes(a))) return false
  if (q.q) {
    const t = q.q.toLowerCase()
    if (![p.title, p.city, p.state, p.zip, p.address, p.category].some((s) => s.toLowerCase().includes(t))) return false
  }
  return true
}

export const useStore = create<State>()(
  persist(
    (set, get) => {
      const me = () => {
        const s = get()
        return s.users.find((u) => u.id === s.currentUserId) ?? null
      }
      const userName = (id?: string) => get().users.find((u) => u.id === id)?.name ?? 'Unknown'
      const prop = (id?: string) => get().properties.find((p) => p.id === id)
      const propTitle = (id: string) => prop(id)?.title ?? 'Property'
      const admins = () => get().users.filter((u) => u.role === 'admin' && u.active).map((u) => u.id)
      const recordLogin = (userId: string, success: boolean) =>
        set((s) => ({ logins: [{ id: uid('le'), userId, at: now(), device: deviceString(), location: 'Current browser session', success }, ...s.logins].slice(0, 200) }))
      const startSession = (u: User, via: string) => {
        set({ currentUserId: u.id, sessionExpiresAt: sessionEnd(), compare: [] })
        recordLogin(u.id, true)
        get().audit(via, u.email, 'auth')
      }
      /** Every mutating action starts here: signed in, session not expired, account still active and (agents) still approved. */
      const requireUser = (): User | Result => {
        const u = me()
        const exp = get().sessionExpiresAt
        if (!u || !exp || new Date(exp).getTime() < Date.now()) return fail('Your session has ended. Please sign in again.')
        if (!u.active) return fail('Your account is deactivated.')
        if (u.role === 'agent' && !isWorkingAgent(u)) return fail('Your agent license is not verified.')
        return u
      }
      const user = (id?: string) => get().users.find((x) => x.id === id)

      /**
       * The only place notifications are created. Enforces the rules in config/notifications.ts for every event.
       * `system: true` = not caused by the signed-in user, so nobody is treated as the actor.
       */
      const emit = (event: NotificationEvent, to: (string | undefined)[], title: string, body: string, o: { ref?: string; propertyId?: string; link?: string; system?: boolean } = {}) => {
        const r: NotificationRule = NOTIFICATION_RULES[event]
        const actor = o.system ? undefined : get().currentUserId
        ;[...new Set(to)].forEach((id) => {
          const u = user(id)
          if (!u || !u.active || u.id === actor || !r.roles.includes(u.role)) return
          const mine = get().notifications.filter((n) => n.userId === u.id && n.event === event && n.ref === o.ref)
          if (r.once && o.ref && mine.length) return
          let link = o.link ?? (typeof r.link === 'string' ? r.link : r.link[u.role]) ?? '/dashboard/notifications'
          if (!canAccessPath(u, link)) link = '/dashboard/notifications'
          const note: Notification = { id: uid('n'), userId: u.id, kind: r.kind, title, body, link, read: false, at: now(), event, ref: o.ref, propertyId: o.propertyId }
          const open = mine.find((n) => !n.read && (r.merge ? !!o.ref : n.title === title && n.body === body))
          set((s) => {
            const rest = open ? s.notifications.filter((n) => n.id !== open.id) : s.notifications
            let kept = 0
            // keep the newest 100 per user, so a busy account can't push out other people's notifications
            return { notifications: [open ? { ...note, id: open.id } : note, ...rest].filter((n) => n.userId !== u.id || ++kept <= 100) }
          })
        })
      }

      const isLive = (p: Property) => p.status === 'Active' || p.status === 'Pending'
      const savers = (id: string) => Object.entries(get().saved).filter(([, ids]) => ids.includes(id)).map(([k]) => k)
      const eventMeta = (p: Property | undefined) => ({ propertyId: p?.id })

      /** Closes everything still open on a property that is leaving the market, and tells each affected buyer once. */
      const closeOpenActivity = (p: Property, reason: string, skipBuyer?: string) => {
        const s0 = get()
        const affected = new Set<string>()
        const mine = { offer: (o: Offer) => o.propertyId === p.id && OPEN_OFFER.includes(o.status), appt: (a: Appointment) => a.propertyId === p.id && ACTIVE_APPT.includes(a.status), app: (a: RentalApplication) => a.propertyId === p.id && a.status === 'Submitted', oh: (o: OpenHouse) => o.propertyId === p.id && !o.cancelled && !openHouseOver(o) }
        s0.offers.filter(mine.offer).forEach((o) => affected.add(o.buyerId))
        s0.appointments.filter(mine.appt).forEach((a) => affected.add(a.buyerId))
        s0.applications.filter(mine.app).forEach((a) => affected.add(a.applicantId))
        s0.openHouses.filter(mine.oh).forEach((o) => o.attendees.forEach((a) => affected.add(a)))
        set((s) => ({
          offers: s.offers.map((o) => (mine.offer(o) ? { ...o, status: 'Rejected', updatedAt: now(), history: [...o.history, { id: uid('oe'), at: now(), by: 'System', action: 'Closed', message: reason }] } : o)),
          appointments: s.appointments.map((a) => (mine.appt(a) ? { ...a, status: 'Cancelled' } : a)),
          applications: s.applications.map((a) => (mine.app(a) ? { ...a, status: 'Declined', decidedAt: now() } : a)),
          openHouses: s.openHouses.map((o) => (mine.oh(o) ? { ...o, cancelled: true } : o)),
        }))
        if (skipBuyer) affected.delete(skipBuyer)
        emit('listing.unavailable', [...affected], 'Home no longer available', `${p.title}: ${reason} Your open requests for it were closed.`, { ...eventMeta(p), ref: p.id })
      }
      /** Under contract: viewings may continue as back-up, but public open houses stop. */
      const cancelOpenHousesFor = (p: Property, reason: string) => {
        get().openHouses.filter((o) => o.propertyId === p.id && !o.cancelled && !openHouseOver(o)).forEach((o) => {
          set((s) => ({ openHouses: s.openHouses.map((x) => (x.id === o.id ? { ...x, cancelled: true } : x)) }))
          emit('openhouse.cancelled', o.attendees, 'Open house cancelled', `The open house at ${p.title} on ${o.date} was cancelled: ${reason}`, { ...eventMeta(p), ref: o.id })
        })
      }

      /**
       * Moves a property, with all its open work, from its current agent to `toId`. Access follows property.agentId, so the previous
       * agent loses it immediately. Closed records keep the original agent's id as history. Returns buyers whose contact changed.
       */
      const handOver = (p: Property, toId: string, note?: string, bySystem = false): string[] => {
        const by = bySystem ? null : me()
        const fromId = p.agentId
        const s0 = get()
        const buyers = new Set<string>()
        const swap = (id: string) => (id === fromId ? toId : id)
        const clash = (a: Appointment) => s0.appointments.some((x) => x.id !== a.id && x.agentId === toId && x.date === a.date && x.time === a.time && ACTIVE_APPT.includes(x.status))
        const openAppt = (a: Appointment) => a.propertyId === p.id && ACTIVE_APPT.includes(a.status)
        const openDeal = (d: Deal) => d.propertyId === p.id && d.status === 'Under Contract'
        const openOffer = (o: Offer) => o.propertyId === p.id && OPEN_OFFER.includes(o.status)
        s0.appointments.filter(openAppt).forEach((a) => buyers.add(a.buyerId))
        s0.offers.filter(openOffer).forEach((o) => buyers.add(o.buyerId))
        s0.deals.filter(openDeal).forEach((d) => buyers.add(d.buyerId))
        s0.applications.filter((a) => a.propertyId === p.id && a.status === 'Submitted').forEach((a) => buyers.add(a.applicantId))
        s0.leases.filter((l) => l.propertyId === p.id && (l.status === 'Active' || l.status === 'Upcoming')).forEach((l) => buyers.add(l.tenantId))
        const record: AgentAssignment = { id: uid('as'), propertyId: p.id, propertyTitle: p.title, sellerId: p.sellerId, fromAgentId: fromId || undefined, toAgentId: toId || undefined, byId: by?.id ?? 'system', byName: by?.name ?? 'System', at: now(), note: note?.trim() || undefined }
        // property conversations: the new agent takes the previous agent's seat (unless they already have their own with that person)
        const threads = fromId && toId
          ? s0.threads.map((t) => {
              if (t.propertyId !== p.id || !t.participantIds.includes(fromId) || t.participantIds.includes(toId)) return t
              return { ...t, participantIds: t.participantIds.map(swap) }
            })
          : s0.threads
        const movedThreads = new Set(threads.filter((t, i) => t !== s0.threads[i]).map((t) => t.id))
        set((s) => ({
          assignments: [record, ...s.assignments],
          properties: s.properties.map((x) => (x.id === p.id ? { ...x, agentId: toId } : x)),
          ...(toId ? {
            appointments: s.appointments.map((a) => (openAppt(a) ? { ...a, agentId: toId, status: a.status === 'Confirmed' && clash(a) ? 'Requested' : a.status } : a)),
            offers: s.offers.map((o) => (openOffer(o) || s0.deals.some((d) => openDeal(d) && d.offerId === o.id) ? { ...o, agentId: toId } : o)),
            deals: s.deals.map((d) => (openDeal(d) ? { ...d, agentId: toId } : d)),
            openHouses: s.openHouses.map((o) => (o.propertyId === p.id && !openHouseOver(o) ? { ...o, hostId: swap(o.hostId) } : o)),
            threads,
            messages: s.messages.map((m) => (movedThreads.has(m.threadId) && fromId && m.readBy.includes(fromId) && !m.readBy.includes(toId) ? { ...m, readBy: [...m.readBy, toId] } : m)),
          } : {}),
          // the previous agent's unread alerts about this property are no longer theirs to act on
          notifications: s.notifications.map((n) => (fromId && n.userId === fromId && n.propertyId === p.id && !n.read ? { ...n, read: true } : n)),
        }))
        if (fromId && toId) moveLeads(p, fromId, toId)
        get().audit(fromId && toId ? 'Reassigned agent' : toId ? 'Assigned agent' : 'Removed agent', `${p.title}: ${fromId ? userName(fromId) : 'unassigned'} → ${toId ? userName(toId) : 'unassigned'}`, 'admin')
        return [...buyers]
      }
      /** Open leads about the property follow it. A buyer who is also active on another of the previous agent's homes stays their client too. */
      const moveLeads = (p: Property, fromId: string, toId: string) => {
        const agentName = userName(toId)
        const noteOf = (text: string) => ({ id: uid('n'), text, at: now(), by: 'System' })
        get().leads.filter((l) => l.agentId === fromId && l.propertyId === p.id && l.stage !== 'Closed').forEach((l) => {
          const s0 = get()
          const email = l.email.toLowerCase()
          const buyer = s0.users.find((x) => x.email.toLowerCase() === email)
          const other = buyer && [...s0.appointments.filter((a) => a.buyerId === buyer.id && ACTIVE_APPT.includes(a.status)), ...s0.offers.filter((o) => o.buyerId === buyer.id && OPEN_OFFER.includes(o.status))]
            .map((r) => prop(r.propertyId)).find((x) => x && x.id !== p.id && x.agentId === fromId)
          const target = s0.leads.find((x) => x.agentId === toId && x.stage !== 'Closed' && x.email.toLowerCase() === email)
          const handed = noteOf(`Handed over with ${p.title} (now with ${agentName})`)
          if (other) {
            const fresh: Lead = { ...l, id: uid('l'), agentId: toId, notes: [handed], communications: [], createdAt: now(), updatedAt: now() }
            set((s) => ({ leads: [...(target ? [] : [fresh]), ...s.leads.map((x) => (x.id === l.id ? { ...x, propertyId: other.id, notes: [noteOf(`${p.title} was reassigned to ${agentName}`), ...x.notes], updatedAt: now() } : x))] }))
          } else if (target) {
            const stage = LEAD_STAGES[Math.max(LEAD_STAGES.indexOf(target.stage), LEAD_STAGES.indexOf(l.stage))]
            set((s) => ({
              leads: s.leads.filter((x) => x.id !== l.id).map((x) => (x.id === target.id ? { ...x, stage, propertyId: p.id, notes: [handed, ...l.notes, ...x.notes], communications: [...l.communications, ...x.communications], updatedAt: now() } : x)),
              followUps: s.followUps.map((f) => (f.leadId === l.id ? { ...f, leadId: target.id, agentId: f.done ? f.agentId : toId } : f)),
            }))
          } else {
            set((s) => ({
              leads: s.leads.map((x) => (x.id === l.id ? { ...x, agentId: toId, notes: [handed, ...x.notes], updatedAt: now() } : x)),
              followUps: s.followUps.map((f) => (f.leadId === l.id && !f.done ? { ...f, agentId: toId } : f)),
            }))
          }
        })
      }
      /** Tells the people affected by an assignment, one message each, however many properties it covered. */
      const announceAssignment = (moves: { p: Property; buyers: string[] }[], toId: string, sellerId: string) => {
        if (!moves.length) return
        const u = me()
        const what = moves.length === 1 ? moves[0].p.title : `${moves.length} properties`
        const meta = moves.length === 1 ? { propertyId: moves[0].p.id, ref: moves[0].p.id } : {}
        const to = user(toId)
        if (toId) emit('assignment.new_agent', [toId], moves.length === 1 ? 'Property assigned to you' : 'Properties assigned to you', `You are now the agent for ${what} (owner: ${userName(sellerId)}). Open viewings, offers and leads were moved to you.`, meta)
        const prev = new Map<string, Property[]>()
        moves.forEach(({ p }) => { if (p.agentId) prev.set(p.agentId, [...(prev.get(p.agentId) ?? []), p]) })
        prev.forEach((ps, id) => emit('assignment.previous_agent', [id], 'Property reassigned', `${ps.length === 1 ? ps[0].title : `${ps.length} properties`} ${ps.length === 1 ? 'is' : 'are'} now handled by ${to?.name ?? 'the administrator'}. You no longer have access.`, meta))
        emit('assignment.seller', [sellerId], toId ? 'Your agent' : 'Agent removed', to ? `${to.name} (${to.phone}) now represents ${what}.` : `${what} has no agent at the moment; the administrator will assign one.`, meta)
        const buyers = new Set(moves.flatMap((m) => m.buyers))
        if (to) buyers.forEach((b) => { const m = moves.find((x) => x.buyers.includes(b))!; emit('assignment.buyer', [b], 'Your contact person changed', `${to.name} (${to.phone}) now handles ${m.p.title}. Your viewings, offers and messages stay in place.`, { propertyId: m.p.id, ref: m.p.id }) })
        if (u && u.role !== 'admin') emit('assignment.admin', admins(), 'Listing reassigned by a broker', `${u.name} assigned ${what} to ${to?.name}.`, meta)
      }

      const applyStatus = (p: Property, status: ListingStatus, reason?: string) =>
        set((s) => ({ properties: s.properties.map((x) => (x.id === p.id ? { ...x, status, rejectionReason: status === 'Rejected' ? reason : undefined, submittedAt: status === 'Under Review' ? now() : x.submittedAt } : x)) }))

      /** On submission, a seller who already has an agent (set by the admin) gets that agent on the new listing straight away. */
      const applyStandingAgent = (p: Property): Property => {
        const std = user(p.sellerId)?.assignedAgentId
        if (p.agentId || !std || !isWorkingAgent(user(std))) return p
        handOver(p, std, "Seller's assigned agent", true)
        emit('assignment.new_agent', [std], 'Property assigned to you', `${userName(p.sellerId)} added ${p.title}. You are their assigned agent.`, { propertyId: p.id, ref: p.id })
        return prop(p.id)!
      }
      /** Where a submitted listing goes: review if approval is on, or if nobody is assigned yet (a live listing always has an agent). */
      const submitTarget = (p: Property): ListingStatus => (get().config.requireListingApproval || !isWorkingAgent(user(p.agentId)) ? 'Under Review' : 'Active')
      const afterSubmit = (p: Property) => {
        const needsAgent = !isWorkingAgent(user(p.agentId))
        const pref = user(p.preferredAgentId)
        emit('listing.submitted', admins(), needsAgent ? 'Listing needs an agent and approval' : 'Listing awaiting approval', `${p.title} was submitted by ${userName(p.sellerId)}.${needsAgent && pref ? ` Requested agent: ${pref.name}.` : ''}`, { ...eventMeta(p), ref: p.id })
      }
      const publish = (p: Property) => {
        applyStatus(p, 'Active')
        announceListing({ ...p, status: 'Active' })
      }

      /** Seller or agent submits a listing: standing agent applied, then review or (approval off) straight to market. */
      const submit = (p0: Property): Result => {
        const p = applyStandingAgent(p0)
        const target = submitTarget(p)
        get().audit(`Listing status: ${p0.status} → ${target}`, p.title, 'property')
        if (target === 'Under Review') { applyStatus(p, target); afterSubmit(p); return ok(get().config.requireListingApproval ? 'Submitted for admin approval' : 'Submitted: it goes live as soon as the administrator assigns an agent') }
        publish(p)
        emit('listing.status', [p.sellerId, p.agentId], 'Listing published', `${p.title} is now live.`, { ref: p.id, propertyId: p.id })
        return ok('Listing published')
      }

      /** Saves the lease and its ledger, marks the home Rented, closes everyone else's requests and the tenant's CRM lead. */
      const startLease = (lease: Lease, p: Property) => {
        set((s) => ({ leases: [lease, ...s.leases], rentPayments: [...s.rentPayments, ...buildRentSchedule(lease, [])] }))
        closeOpenActivity(p, 'it has been rented.', lease.tenantId)
        const tenant = user(lease.tenantId)
        const yearly = Math.round(lease.monthlyRent * 12)
        set((s) => ({
          properties: s.properties.map((x) => (x.id === p.id ? { ...x, status: 'Rented' } : x)),
          leads: s.leads.map((l) => (tenant && l.intent === 'Rent' && l.propertyId === p.id && l.agentId === p.agentId && l.stage !== 'Closed' && l.email.toLowerCase() === tenant.email.toLowerCase()
            ? { ...l, stage: 'Closed', closedValue: yearly, updatedAt: now(), notes: [{ id: uid('n'), text: `Closed: leased ${p.title} at ${fmt$(lease.monthlyRent)}/mo`, at: now(), by: 'System' }, ...l.notes] } : l)),
        }))
      }
      /** A lease finished: if no other lease covers the home, it returns to Draft so it can be listed again. */
      const vacate = (propertyId: string) => {
        if (get().leases.some((l) => l.propertyId === propertyId && (l.status === 'Active' || l.status === 'Upcoming'))) return
        set((s) => ({ properties: s.properties.map((x) => (x.id === propertyId && x.status === 'Rented' ? { ...x, status: 'Draft' } : x)) }))
      }

      /** Same property, overlapping times; or the same host in two places at once. */
      const openHouseClash = (o: Pick<OpenHouse, 'propertyId' | 'date' | 'start' | 'end'>, hostId: string, ignoreId?: string) => {
        const c = get().openHouses.find((x) => x.id !== ignoreId && !x.cancelled && x.date === o.date && (x.propertyId === o.propertyId || x.hostId === hostId) && !(o.end <= x.start || o.start >= x.end))
        return c ? (c.propertyId === o.propertyId ? 'This overlaps another open house for the same property.' : 'You are already hosting another open house at that time.') : null
      }

      const postMessage = (t: Thread, from: User, body: string, silent = false) => {
        set((s) => ({
          messages: [...s.messages, { id: uid('m'), threadId: t.id, fromId: from.id, text: body, at: now(), readBy: [from.id] }],
          threads: s.threads.map((x) => (x.id === t.id ? { ...x, updatedAt: now() } : x)),
        }))
        const p = prop(t.propertyId)
        // answering in the conversation also answers the inquiry it came from
        if (p && canManageProperty(get().users, from, p)) set((s) => ({ inquiries: s.inquiries.map((i) => (i.propertyId === p.id && !i.replied && i.fromUserId && t.participantIds.includes(i.fromUserId) ? { ...i, replied: true, repliedBy: from.name, repliedAt: now() } : i)) }))
        if (!silent) emit('message.new', t.participantIds, `New message from ${from.name}`, `${t.subject}: ${body.slice(0, 80)}`, { ref: t.id, propertyId: t.propertyId, link: `/dashboard/messages?t=${t.id}` })
      }
      const openThread = (a: string, b: string, subject: string, propertyId?: string): Thread => {
        const existing = get().threads.find((th) => th.propertyId === propertyId && th.participantIds.length === 2 && th.participantIds.includes(a) && th.participantIds.includes(b))
        if (existing) return existing
        const t: Thread = { id: uid('t'), propertyId, participantIds: [a, b], subject: subject || 'Conversation', createdAt: now(), updatedAt: now() }
        set((s) => ({ threads: [t, ...s.threads] }))
        return t
      }

      /** Adds a lead without permission checks; `silent` when another notification already covers the same event. */
      const insertLead = (l: Omit<Lead, 'id' | 'notes' | 'communications' | 'createdAt' | 'updatedAt'>, note: string, silent: boolean) => {
        const id = uid('l')
        const by = me()?.name ?? 'System'
        set((s) => ({ leads: [{ ...l, id, notes: [{ id: uid('n'), text: note, at: now(), by }], communications: [], createdAt: now(), updatedAt: now() }, ...s.leads] }))
        autoFollowUp(id, l.agentId, `First contact: ${l.name}`, 'Call', 1)
        if (!silent) emit('lead.new', [l.agentId], 'New lead', `${l.name} (${l.source}): wants to ${l.intent.toLowerCase()} in ${l.preferredCity}.`, { ref: id, link: `/dashboard/leads/${id}` })
        get().audit('Created lead', l.name, 'crm')
        return id
      }
      const isRes = (x: unknown): x is Result => typeof x === 'object' && x !== null && 'ok' in x

      /** Alert buyers whose saved search (alerts on) or preferences match a newly published listing. Once per buyer and listing. */
      const announceListing = (p: Property) => {
        const told = new Set<string>()
        const send = (id: string, title: string, body: string) => { if (!told.has(id)) { told.add(id); emit('listing.match', [id], title, body, { ref: p.id, propertyId: p.id, link: `/property/${p.id}` }) } }
        get().savedSearches.filter((ss) => ss.alerts && matchesSearchParams(p, ss.params)).forEach((ss) => send(ss.userId, 'Saved search match', `${p.title} matches "${ss.name}".`))
        Object.entries(get().preferences).forEach(([id, pref]) => {
          if (pref.city === p.city && p.price <= pref.budget * 1.1 && p.listingType === pref.listingType) send(id, 'New property match', `${p.title} in ${p.city} matches your preferences.`)
        })
      }

      /** Make sure a buyer engaging with a listing agent exists as a CRM lead (Workflow F). Returns the lead id. No separate alert: the inquiry, viewing or agreement already notifies the agent. */
      const ensureLead = (buyer: User, agentId: string, p: Property | undefined, source: Lead['source'], note: string) => {
        const existing = get().leads.find((l) => l.email.toLowerCase() === buyer.email.toLowerCase() && l.agentId === agentId && l.stage !== 'Closed')
        if (existing) {
          set((s) => ({ leads: s.leads.map((l) => (l.id === existing.id ? { ...l, updatedAt: now(), propertyId: p?.id ?? l.propertyId, notes: [{ id: uid('n'), text: note, at: now(), by: 'System' }, ...l.notes] } : l)) }))
          return existing.id
        }
        return insertLead({
          name: buyer.name, email: buyer.email, phone: buyer.phone, source, budget: p?.price ?? 0, intent: p?.listingType === 'rent' ? 'Rent' : 'Buy',
          preferredCity: p?.city ?? buyer.city, timeline: '1-3 months', preApproved: false, stage: 'New Lead', priority: 'Medium', score: 50, agentId, propertyId: p?.id,
        }, note, true)
      }

      /** Accepted offer → purchase transaction (escrow) with the steps a US closing goes through. */
      const createDeal = (o: Offer, price: number) => {
        const t = o.terms ?? defaultTerms(price)
        const acc = new Date()
        const d = (n: number) => isoDate(addDays(n, acc))
        const closeIn = (offset: number) => { const c = new Date(t.closingDate + 'T12:00'); c.setDate(c.getDate() - offset); const v = isoDate(c); return v < today() ? today() : v }
        const financed = t.financing !== 'Cash'
        const steps: DealStep[] = [
          { key: 'earnest', label: `Earnest money deposit (${fmt$(t.earnestMoney)}) received in escrow`, dueDate: d(3), status: 'Pending' },
          ...(t.inspectionContingency ? [{ key: 'inspection' as const, label: 'Home inspection completed and accepted', dueDate: d(t.contingencyDays), status: 'Pending' as const, contingency: true }] : []),
          ...(t.appraisalContingency || financed ? [{ key: 'appraisal' as const, label: 'Appraisal at or above the contract price', dueDate: d(Math.max(t.contingencyDays, 14)), status: 'Pending' as const, contingency: t.appraisalContingency }] : []),
          ...(financed ? [{ key: 'loan' as const, label: `${t.financing} loan approved (clear to close)`, dueDate: closeIn(7), status: 'Pending' as const, contingency: t.financingContingency }] : []),
          { key: 'title', label: 'Title search clear and title insurance issued', dueDate: closeIn(4), status: 'Pending' },
          { key: 'walkthrough', label: 'Final walk-through by the buyer', dueDate: closeIn(1), status: 'Pending' },
          { key: 'closing', label: 'Closing: documents signed, funds disbursed, keys delivered', dueDate: t.closingDate, status: 'Pending' },
        ]
        const deal: Deal = { id: uid('deal'), offerId: o.id, propertyId: o.propertyId, buyerId: o.buyerId, sellerId: o.sellerId, agentId: o.agentId, price, terms: t, acceptedAt: now(), steps, status: 'Under Contract' }
        set((s) => ({ deals: [deal, ...s.deals] }))
        const p = prop(o.propertyId)
        emit('deal.opened', [o.buyerId, o.sellerId, o.agentId], 'Offer accepted: under contract', `${propTitle(o.propertyId)} is under contract at ${fmt$(price)}. Target closing ${t.closingDate}. Follow the steps under Closings.`, { ref: deal.id, propertyId: o.propertyId })
        if (p) cancelOpenHousesFor(p, 'the home is under contract.')
        get().audit('Deal opened (under contract)', `${propTitle(o.propertyId)}: ${fmt$(price)}`, 'deal')
        return deal
      }

      /** Deal falls through: listing goes back on the market, the offer is terminated, everyone is told. */
      const closeDeal = (d: Deal, reason: string, refund: boolean, by: string): Result => {
        set((s) => ({
          deals: s.deals.map((x) => (x.id === d.id ? { ...x, status: 'Cancelled', cancelReason: reason, earnestRefunded: refund } : x)),
          offers: s.offers.map((o) => (o.id === d.offerId ? { ...o, status: 'Terminated', updatedAt: now(), history: [...o.history, { id: uid('oe'), at: now(), by, action: 'Terminated', message: reason }] } : o)),
          properties: s.properties.map((x) => (x.id === d.propertyId && x.status === 'Pending' ? { ...x, status: 'Active' } : x)),
        }))
        const money = refund ? `Earnest money (${fmt$(d.terms.earnestMoney)}) is returned to the buyer under the contingency.` : 'Earnest money is handled as the contract specifies.'
        emit('deal.cancelled', [d.buyerId, d.sellerId, d.agentId], 'Deal cancelled', `${propTitle(d.propertyId)}: ${reason} ${money}`, { ref: d.id, propertyId: d.propertyId })
        get().audit('Deal cancelled', `${propTitle(d.propertyId)}: ${reason}`, 'deal', 'warning')
        return ok(`Deal cancelled. ${money} The listing is back on the market.`)
      }

      const autoFollowUp = (leadId: string, agentId: string, title: string, channel: FollowUp['channel'], inDays: number) => {
        const existing = get().followUps.find((f) => f.leadId === leadId && f.title === title && !f.done)
        if (existing) return existing.id
        const id = uid('f')
        set((s) => ({ followUps: [{ id, leadId, agentId, title, channel, dueDate: isoDate(addDays(inDays)), dueTime: '10:00', done: false, createdBy: 'manual' }, ...s.followUps] }))
        return id
      }

      return {
        ...initialData(),
        currentUserId: null,
        sessionExpiresAt: null,
        theme: 'light',
        seededDocs: true, // clean start: no sample documents (the test fixture sets this to false)

        /* ================= SESSION ================= */
        login: async (email, password) => {
          const e = email.trim().toLowerCase()
          if (!e || !password) return fail('Enter your email and password.')
          const u = get().users.find((x) => x.email.toLowerCase() === e)
          if (!u) return fail('Invalid email or password.')
          // slow down password guessing: 5 wrong passwords in 10 minutes pause sign-in for that account
          const recent = get().logins.filter((l) => l.userId === u.id)
          const lastOk = recent.findIndex((l) => l.success)
          const fails = (lastOk < 0 ? recent : recent.slice(0, lastOk)).filter((l) => Date.now() - new Date(l.at).getTime() < LOGIN_LIMIT.minutes * 60_000)
          if (fails.length >= LOGIN_LIMIT.failures) return fail(`Too many wrong passwords. Try again in ${LOGIN_LIMIT.minutes} minutes or reset your password.`)
          const valid = await verifyPassword(password, u.passwordSalt, u.passwordHash)
          if (!valid) {
            recordLogin(u.id, false)
            get().audit('Failed login attempt', u.email, 'auth', 'warning')
            return fail('Invalid email or password.')
          }
          if (!u.active) {
            recordLogin(u.id, false)
            get().audit('Blocked login: inactive account', u.email, 'auth', 'warning')
            return fail('This account has been deactivated by an administrator.')
          }
          if (!u.verified) return fail('Please verify your email address before signing in.')
          if (u.role === 'agent' && u.approval === 'pending') return fail('Your real-estate license is awaiting verification by the administrator. You can sign in once it is approved.')
          if (u.role === 'agent' && u.approval === 'rejected') return fail(`Your agent registration was not approved${u.approvalNote ? `: ${u.approvalNote}` : '.'} Contact the administrator.`)
          startSession(u, 'Signed in')
          return ok('Signed in', u.id)
        },
        /** Password-free sign-in for the automated tests only. In the real app it always refuses. */
        quickLogin: (email) => {
          if (import.meta.env.MODE !== 'test') return fail('Not available.')
          const u = get().users.find((x) => x.email === email)
          if (!u) return fail('Account not found.')
          if (!u.active) return fail('This account is deactivated.')
          if (u.role === 'agent' && u.approval && u.approval !== 'approved') return fail('This agent is awaiting license verification.')
          startSession(u, 'Signed in (demo panel)')
          return ok('Signed in', u.id)
        },
        logout: (reason) => {
          const u = me()
          if (u) get().audit(reason ? `Signed out (${reason})` : 'Signed out', u.email, 'auth')
          set({ currentUserId: null, sessionExpiresAt: null, compare: [] })
        },
        validateSession: () => {
          const s = get()
          if (!s.currentUserId) return fail('Not signed in')
          const u = me()
          if (!u) { set({ currentUserId: null, sessionExpiresAt: null }); return fail('Your account no longer exists. Please sign in again.') }
          if (!u.active) { get().logout('account deactivated'); return fail('Your account was deactivated by an administrator.') }
          if (u.role === 'agent' && u.approval && u.approval !== 'approved') { get().logout('license not verified'); return fail('Your agent license is not verified.') }
          if (!s.sessionExpiresAt || new Date(s.sessionExpiresAt).getTime() < Date.now()) { get().logout('session expired'); return fail('Your session expired. Please sign in again.') }
          return ok()
        },
        touchSession: () => {
          const s = get()
          if (!s.currentUserId || !s.sessionExpiresAt) return
          // sliding expiry; only write when meaningfully stale to avoid needless storage churn
          if (new Date(s.sessionExpiresAt).getTime() - Date.now() < (SESSION_HOURS - 0.5) * 3600_000) set({ sessionExpiresAt: sessionEnd() })
        },
        register: async (data) => {
          if (!get().config.allowRegistrations) return fail('New registrations are temporarily disabled by the administrator.')
          if (!['buyer', 'seller', 'agent'].includes(data.role)) return fail('Choose Buyer/Tenant, Seller/Landlord or Agent/Broker.')
          const email = data.email.trim().toLowerCase()
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return fail('Enter a valid email address.')
          if (!/^(?=.*[A-Z])(?=.*\d).{8,}$/.test(data.password)) return fail('Password must be 8+ characters with an uppercase letter and a number.')
          if (get().users.some((u) => u.email.toLowerCase() === email)) return fail('An account with this email already exists.')
          if (data.name.trim().length < 2) return fail('Enter your full name.')
          if (data.role === 'agent') {
            if (!data.license || data.license.trim().length < 4) return fail('Enter your real-estate license number.')
            if (!data.licenseState || !/^[A-Z]{2}$/.test(data.licenseState)) return fail('Choose the state that issued your license.')
          }
          const salt = generateSalt()
          const hash = await hashPassword(data.password, salt)
          const id = uid('u')
          const user: User = {
            id, name: data.name.trim(), email, role: data.role, phone: data.phone, city: data.city.trim(), state: data.state, passwordSalt: salt, passwordHash: hash,
            active: true, verified: false, createdAt: now(),
            ...(data.role === 'agent'
              ? { title: 'Licensed Real Estate Agent', company: 'EstateVerse Realty', dealsClosed: 0, specialties: [], license: data.license!.trim().toUpperCase(), licenseState: data.licenseState, buyerFeePct: 2.5, approval: 'pending' as const }
              : {}),
          }
          set((s) => ({ users: [...s.users, user] }))
          get().audit('Registered account', `${email} (${data.role})`, 'auth')
          return ok(data.role === 'agent' ? 'Account created; awaiting license verification' : 'Account created', id)
        },
        requestCode: (email, purpose) => {
          const u = get().users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase())
          if (!u) return fail('No account found with that email')
          // the code is shown on screen (there is no email service), so allowing this for admins would let anyone at this browser take over the platform
          if (purpose === 'reset' && u.role === 'admin') return fail('Administrator passwords can\'t be reset here. Sign in and change it under Profile.')
          const n = new Uint32Array(1)
          crypto.getRandomValues(n)
          const code = String(100000 + (n[0] % 900000))
          codes.set(`${purpose}:${u.id}`, { code, expires: Date.now() + 10 * 60_000, tries: 0 })
          return ok(code, u.id)
        },
        checkCode: (email, purpose, code) => {
          const u = get().users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase())
          const c = u && codes.get(`${purpose}:${u.id}`)
          if (!u || !c || c.expires < Date.now()) return fail('This code has expired. Request a new one.')
          if (++c.tries > 5) { codes.delete(`${purpose}:${u.id}`); return fail('Too many attempts. Request a new code.') }
          return c.code === code ? ok() : fail('That code is incorrect. Check the simulated inbox above.')
        },
        verifyUser: (id, code) => {
          const u = user(id)
          if (!u) return fail('Account not found.')
          const c = get().checkCode(u.email, 'verify', code)
          if (!c.ok) return c
          codes.delete(`verify:${id}`)
          set((s) => ({ users: s.users.map((x) => (x.id === id ? { ...x, verified: true } : x)) }))
          if (u.role === 'agent') emit('agent.license_pending', admins(), 'Agent license to verify', `${u.name} registered as an agent (license ${u.license}, ${u.licenseState}). Verify and approve to activate.`, { ref: id, system: true })
          return ok('Email verified')
        },
        resetPassword: async (email, password, code) => {
          const u = get().users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase())
          if (!u) return fail('No account found with that email.')
          if (!/^(?=.*[A-Z])(?=.*\d).{8,}$/.test(password)) return fail('Password must be 8+ characters with an uppercase letter and a number.')
          const c = get().checkCode(email, 'reset', code)
          if (!c.ok) return c
          codes.delete(`reset:${u.id}`)
          const salt = generateSalt()
          const hash = await hashPassword(password, salt)
          set((s) => ({ users: s.users.map((x) => (x.id === u.id ? { ...x, passwordSalt: salt, passwordHash: hash } : x)), logins: s.logins.filter((l) => !(l.userId === u.id && !l.success)) }))
          get().audit('Password reset', u.email, 'auth', 'warning')
          return ok('Password updated')
        },
        changePassword: async (current, next) => {
          const u = me()
          if (!u) return fail('Please sign in again.')
          if (!(await verifyPassword(current, u.passwordSalt, u.passwordHash))) return fail('Current password is incorrect.')
          if (!/^(?=.*[A-Z])(?=.*\d).{8,}$/.test(next)) return fail('New password must be 8+ characters with an uppercase letter and a number.')
          if (current === next) return fail('Choose a password different from your current one.')
          const salt = generateSalt()
          const hash = await hashPassword(next, salt)
          set((s) => ({ users: s.users.map((x) => (x.id === u.id ? { ...x, passwordSalt: salt, passwordHash: hash } : x)) }))
          get().audit('Changed password', u.email, 'auth')
          return ok('Password updated')
        },
        updateProfile: (patch) => {
          const u = me()
          if (!u) return fail('Please sign in again.')
          if (patch.name !== undefined && patch.name.trim().length < 2) return fail('Name is too short.')
          if (patch.phone !== undefined && patch.phone && !/^\(\d{3}\) \d{3}-\d{4}$/.test(patch.phone)) return fail('Phone must use the US format (555) 555-5555.')
          if (patch.state !== undefined && !/^[A-Z]{2}$/.test(patch.state)) return fail('State must be a 2-letter code, e.g. FL.')
          // only whitelisted profile fields can change here, never role, active, password or email
          const safe: ProfilePatch = {}
          if (patch.buyerFeePct !== undefined && (u.role !== 'agent' || !(patch.buyerFeePct >= 0 && patch.buyerFeePct <= 6))) return fail('Buyer agreement fee must be between 0% and 6%.')
          ;(['name', 'phone', 'city', 'state', 'bio', 'title', 'avatar', 'buyerFeePct', 'specialties'] as const).forEach((k) => { if (k in patch) (safe as Record<string, unknown>)[k] = patch[k] })
          set((s) => ({ users: s.users.map((x) => (x.id === u.id ? { ...x, ...safe } : x)) }))
          get().audit('Updated profile', u.email, 'auth')
          return ok('Profile saved')
        },
        toggleTheme: () => set((s) => ({ theme: s.theme === 'light' ? 'dark' : 'light' })),

        /* ================= PROPERTIES ================= */
        addProperty: (p, mode) => {
          const u = requireUser(); if (isRes(u)) return u
          if (u.role !== 'seller' && u.role !== 'admin') return fail('Only Seller/Landlord accounts can create listings.')
          const sellerId = u.role === 'seller' ? u.id : p.sellerId
          if (user(sellerId)?.role !== 'seller') return fail('Choose the Seller/Landlord who owns this property.')
          // the seller may ask for an agent, but only the administrator assigns one
          const { agentId: asked, ...data } = p
          const preferredAgentId = p.preferredAgentId || asked || undefined
          if (preferredAgentId && !isWorkingAgent(user(preferredAgentId))) return fail('The requested agent is not verified. Choose another agent or leave it to the administrator.')
          const invalid = listingError(p); if (invalid) return fail(invalid)
          if (mode === 'submit') { const lp = leadPaintError(p); if (lp) return fail(lp) }
          const id = uid('p')
          const rec: Property = { ...data, preferredAgentId, id, sellerId, agentId: '', featured: u.role === 'admin' ? p.featured : undefined, rental: p.listingType === 'rent' ? p.rental : undefined, status: 'Draft', createdAt: now(), views: 0, priceHistory: [{ price: p.price, at: now() }] }
          set((s) => ({ properties: [rec, ...s.properties] }))
          get().audit(mode === 'draft' ? 'Saved listing draft' : 'Created listing', p.title, 'property')
          if (mode === 'draft') return ok('Draft saved', id)
          return { ...submit(rec), id } as Result
        },
        updateProperty: (id, patch) => {
          const u = requireUser(); if (isRes(u)) return u
          const p = prop(id)
          if (!p) return fail('Listing not found.')
          if (!canManageProperty(get().users, u, p)) return fail('You can only edit listings you own or that are assigned to you.')
          if (p.status === 'Sold') return fail('A sold property can no longer be edited.')
          if (patch.agentId !== undefined && patch.agentId !== p.agentId && patch.agentId !== p.preferredAgentId) return fail('Only an administrator can change the assigned agent.')
          // whitelist: status, owner, agent, dates, views and price history can never be patched directly
          const clean: Partial<Property> = {}
          ;(['title', 'description', 'category', 'listingType', 'price', 'address', 'city', 'state', 'zip', 'lat', 'lng', 'beds', 'baths', 'sqft', 'lotSqft', 'yearBuilt', 'garage', 'amenities', 'hoaFee', 'propertyTax', 'images', 'videos', 'availableFrom', 'leadPaint', 'rental'] as const)
            .forEach((k) => { if (k in patch) (clean as Record<string, unknown>)[k] = patch[k] })
          if (u.role === 'admin' && 'featured' in patch) clean.featured = patch.featured
          if ('preferredAgentId' in patch && !p.agentId && u.id === p.sellerId) {
            if (patch.preferredAgentId && patch.preferredAgentId !== p.preferredAgentId && !isWorkingAgent(user(patch.preferredAgentId))) return fail('The requested agent is not verified.')
            clean.preferredAgentId = patch.preferredAgentId || undefined
          }
          const next = { ...p, ...clean }
          if (next.listingType !== 'rent') clean.rental = undefined
          const invalid = listingError(next); if (invalid) return fail(invalid)
          if (p.status !== 'Draft') { const lp = leadPaintError(next); if (lp) return fail(lp) }
          if (next.listingType !== p.listingType && !['Draft', 'Rejected'].includes(p.status)) return fail('Unpublish the listing to draft before switching between sale and rent.')
          const priceChanged = clean.price !== undefined && clean.price !== p.price
          if (priceChanged && (p.status === 'Pending' || p.status === 'Rented')) return fail(p.status === 'Pending' ? 'The price is fixed while the home is under contract.' : 'The rent is set by the current lease.')
          set((s) => ({
            properties: s.properties.map((x) => (x.id === id ? { ...x, ...clean, priceHistory: priceChanged ? [...(x.priceHistory ?? [{ price: x.price, at: x.createdAt }]), { price: clean.price!, at: now() }] : x.priceHistory } : x)),
          }))
          get().audit('Edited listing', p.title, 'property')
          if (priceChanged && p.status === 'Active') {
            const dir = clean.price! < p.price ? 'reduced' : 'increased'
            get().audit(`Price ${dir}`, `${p.title}: ${fmt$(p.price)} → ${fmt$(clean.price!)}`, 'property')
            const buyers = [...savers(id), ...get().offers.filter((o) => o.propertyId === id && OPEN_OFFER.includes(o.status)).map((o) => o.buyerId)].filter((x) => user(x)?.role === 'buyer')
            emit('listing.price', [...buyers, p.sellerId, p.agentId], `Price ${dir}`, `${p.title} is now ${fmt$(clean.price!)}${p.listingType === 'rent' ? '/mo' : ''} (was ${fmt$(p.price)}).`, { ref: `${id}:${clean.price}`, propertyId: id, link: `/property/${id}` })
          }
          return ok('Listing updated')
        },
        deleteProperty: (id) => {
          const u = requireUser(); if (isRes(u)) return u
          const p = prop(id)
          if (!p) return fail('Listing not found.')
          if (!(u.role === 'admin' || (u.role === 'seller' && p.sellerId === u.id))) return fail('Only the owner or an administrator can delete a listing.')
          if (get().leases.some((l) => l.propertyId === id && (l.status === 'Active' || l.status === 'Upcoming'))) return fail('This property has a current lease. End the lease before deleting the listing.')
          if (get().deals.some((d) => d.propertyId === id && d.status === 'Under Contract')) return fail('This property is under contract and cannot be deleted.')
          if (get().deals.some((d) => d.propertyId === id && d.status === 'Closed') || get().leases.some((l) => l.propertyId === id)) return fail('This property has a completed sale or lease on record, so it is kept for the books. Unpublish it to draft instead.')
          closeOpenActivity(p, 'the listing was removed.')
          set((s) => ({
            properties: s.properties.filter((x) => x.id !== id),
            compare: s.compare.filter((c) => c !== id),
            saved: Object.fromEntries(Object.entries(s.saved).map(([k, v]) => [k, v.filter((x) => x !== id)])),
            recent: Object.fromEntries(Object.entries(s.recent).map(([k, v]) => [k, v.filter((x) => x !== id)])),
            leads: s.leads.map((l) => (l.propertyId === id ? { ...l, propertyId: undefined } : l)),
          }))
          emit('listing.status', [p.sellerId, p.agentId], 'Listing removed', `${p.title} was deleted by ${u.role === 'admin' ? 'an administrator' : 'the owner'}.`, { ref: id })
          get().audit('Deleted listing', p.title, 'property', 'warning')
          return ok('Listing deleted')
        },
        setPropertyStatus: (id, status, reason) => {
          const u = requireUser(); if (isRes(u)) return u
          const p = prop(id)
          if (!p) return fail('Listing not found.')
          if (get().deals.some((d) => d.propertyId === id && d.status === 'Under Contract')) return fail('This property is under contract. Use the Closing tracker to close or cancel the deal.')
          if (get().deals.some((d) => d.propertyId === id && d.status === 'Closed') && p.status === 'Sold') return fail('This sale is closed. The status is final.')
          if (get().leases.some((l) => l.propertyId === id && (l.status === 'Active' || l.status === 'Upcoming'))) return fail('This property has a current lease. End the lease first.')
          if (status === 'Under Review' || (status === 'Active' && p.status !== 'Pending')) { const lp = leadPaintError(p); if (lp) return fail(lp) }
          const allowed = listingTransitions(get().users, u, p, get().config.requireListingApproval)
          if (!allowed.includes(status)) return fail(u.role === 'admin' ? (['Pending', 'Sold', 'Rented'].includes(status) ? `${status} is set automatically by ${status === 'Rented' ? 'a lease' : 'an accepted offer and its closing'}.` : `Can't change ${p.status} to ${status}.`) : status === 'Active' && p.status !== 'Pending' ? 'Listings must be approved by an administrator before going live.' : `A listing can't move from ${p.status} to ${status}.`)
          if (status === 'Rejected' && !reason?.trim()) return fail('Give a reason for rejecting the listing.')
          if (u.role === 'admin' && status === 'Active') return get().approveListing(id)
          if (u.role !== 'admin' && (status === 'Under Review' || status === 'Active')) return submit(p)
          if (isLive(p) || p.status === 'Rented') closeOpenActivity(p, 'it was taken off the market.')
          applyStatus(p, status, reason)
          get().audit(`Listing status: ${p.status} → ${status}`, p.title, u.role === 'admin' ? 'admin' : 'property')
          if (status === 'Rejected') emit('listing.rejected', [p.sellerId], 'Listing rejected', `${p.title} was rejected: ${reason}`, { ref: id, propertyId: id })
          else if (p.status !== 'Under Review') emit('listing.status', [p.sellerId, p.agentId], `Listing moved to ${status}`, `${p.title} was changed from ${p.status} to ${status} by ${u.name}.`, { ref: id, propertyId: id })
          return ok(`Status set to ${status}`)
        },
        approveListing: (id, agentId) => {
          const u = requireUser(); if (isRes(u)) return u
          if (u.role !== 'admin') return fail('Administrator permission required.')
          const p = prop(id)
          if (!p) return fail('Listing not found.')
          if (!['Under Review', 'Draft', 'Rejected', 'Pending'].includes(p.status)) return fail(`A ${p.status.toLowerCase()} listing can't be approved.`)
          if (get().deals.some((d) => d.propertyId === id && d.status === 'Under Contract')) return fail('This property is under contract.')
          const invalid = listingError(p) ?? leadPaintError(p); if (invalid) return fail(invalid)
          const to = agentId || p.agentId
          if (!isWorkingAgent(user(to))) return fail('Assign a verified agent before publishing this listing.')
          const fresh = to !== p.agentId
          if (fresh) {
            const buyers = handOver(p, to)
            if (p.agentId) emit('assignment.previous_agent', [p.agentId], 'Property reassigned', `${p.title} is now handled by ${userName(to)}. You no longer have access.`, { ref: id, propertyId: id })
            emit('assignment.buyer', buyers, 'Your contact person changed', `${userName(to)} now handles ${p.title}.`, { ref: id, propertyId: id })
          }
          publish(prop(id)!)
          get().audit(`Listing status: ${p.status} → Active`, p.title, 'admin')
          emit('listing.approved', [p.sellerId], 'Listing approved', `${p.title} is now live.${fresh ? ` ${userName(to)} is your agent.` : ''}`, { ref: id, propertyId: id })
          // a newly assigned agent gets one message covering both facts
          if (fresh) emit('assignment.new_agent', [to], 'Property assigned to you', `${p.title} (owner: ${userName(p.sellerId)}) is live and you are its agent.`, { ref: id, propertyId: id })
          else emit('listing.approved', [to], 'Listing approved', `${p.title} is now live in the marketplace.`, { ref: id, propertyId: id })
          return ok(`Published${fresh ? `; assigned to ${userName(to)}` : ''}`)
        },
        reassignPropertyAgent: (id, agentId, note) => {
          const u = requireUser(); if (isRes(u)) return u
          const p = prop(id)
          if (!p) return fail('Listing not found.')
          const scope = managedAgentIds(get().users, u)
          const brokerOk = u.role === 'agent' && !!u.isBroker && !!u.teamAccess && scope !== 'all' && scope.includes(p.agentId) && !!agentId && scope.includes(agentId)
          if (!(u.role === 'admin' || brokerOk)) return fail('Only an administrator (or a broker with team access, within their team) can assign agents.')
          if (p.status === 'Sold') return fail('This sale is closed; the agent stays on record.')
          if ((agentId ?? '') === p.agentId) return fail(agentId ? `${userName(agentId)} is already the agent.` : 'No agent is assigned.')
          if (!agentId) {
            if (!['Draft', 'Under Review', 'Rejected'].includes(p.status)) return fail('A live or rented property must have an agent. Assign a different one instead.')
            handOver(p, '', note)
            announceAssignment([{ p, buyers: [] }], '', p.sellerId)
            return ok('Agent removed')
          }
          if (!isWorkingAgent(user(agentId))) return fail('Choose an active agent with a verified license.')
          const buyers = handOver(p, agentId, note)
          announceAssignment([{ p, buyers }], agentId, p.sellerId)
          // approval is off and the listing was only waiting for an agent → it can go live now
          if (p.status === 'Under Review' && !get().config.requireListingApproval) publish(prop(id)!)
          return ok(`Assigned to ${userName(agentId)}`)
        },
        assignAgentToSeller: (sellerId, agentId, includeExisting) => {
          const u = requireUser(); if (isRes(u)) return u
          if (u.role !== 'admin') return fail('Administrator permission required.')
          const seller = user(sellerId)
          if (seller?.role !== 'seller') return fail('Seller not found.')
          if (agentId && !isWorkingAgent(user(agentId))) return fail('Choose an active agent with a verified license.')
          set((s) => ({ users: s.users.map((x) => (x.id === sellerId ? { ...x, assignedAgentId: agentId ?? undefined } : x)) }))
          get().audit(agentId ? 'Assigned agent to seller' : 'Removed seller\'s agent', `${seller.name} → ${agentId ? userName(agentId) : 'none'}`, 'admin')
          if (!agentId) return ok(`${seller.name} has no standing agent. Existing listings keep their agents.`)
          const list = includeExisting ? get().properties.filter((p) => p.sellerId === sellerId && p.status !== 'Sold' && p.agentId !== agentId) : []
          const moves = list.map((p) => ({ p, buyers: handOver(p, agentId, `Assigned to seller ${seller.name}`) }))
          if (moves.length) announceAssignment(moves, agentId, sellerId)
          else {
            emit('assignment.new_agent', [agentId], 'Seller assigned to you', `You are now the agent for ${seller.name}. Their new listings will come to you.`, { ref: sellerId })
            emit('assignment.seller', [sellerId], 'Your agent', `${userName(agentId)} (${user(agentId)!.phone}) is now your agent for new listings.`, { ref: sellerId })
          }
          if (!get().config.requireListingApproval) moves.filter((m) => m.p.status === 'Under Review').forEach((m) => publish(prop(m.p.id)!))
          return ok(`${userName(agentId)} is now ${seller.name}'s agent${moves.length ? `; ${moves.length} listing(s) moved` : ''}`)
        },
        viewProperty: (id) => {
          const u = me()
          const p = prop(id)
          if (!p || !canViewProperty(get().users, u, p)) return
          set((s) => ({
            properties: s.properties.map((x) => (x.id === id ? { ...x, views: x.views + 1 } : x)),
            recent: u ? { ...s.recent, [u.id]: [id, ...(s.recent[u.id] ?? []).filter((x) => x !== id)].slice(0, 12) } : s.recent,
          }))
        },
        toggleSaved: (id) => {
          const u = me()
          const p = prop(id)
          if (!u || !p || !canViewProperty(get().users, u, p)) return false
          const list = get().saved[u.id] ?? []
          const has = list.includes(id)
          set((s) => ({ saved: { ...s.saved, [u.id]: has ? list.filter((x) => x !== id) : [id, ...list] } }))
          return !has
        },
        toggleCompare: (id) => {
          const c = get().compare
          if (c.includes(id)) { set({ compare: c.filter((x) => x !== id) }); return ok('Removed from comparison') }
          if (c.length >= 4) return fail('You can compare up to 4 properties.')
          set({ compare: [...c, id] })
          return ok('Added to comparison')
        },
        clearCompare: () => set({ compare: [] }),

        /* ================= INQUIRIES & MESSAGES ================= */
        addInquiry: (i) => {
          const u = me()
          const p = prop(i.propertyId)
          if (!p || !isLive(p)) return fail('This listing is not available.')
          if (u && canManageProperty(get().users, u, p)) return fail('This is your own listing.')
          // a signed-in user always writes as themselves, whatever the form sent
          const from = u ? { name: u.name, email: u.email, id: u.id, phone: i.fromPhone || u.phone } : { name: i.fromName.trim(), email: i.fromEmail.trim(), id: undefined, phone: i.fromPhone ?? '' }
          if (from.name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(from.email)) return fail('Enter your name and a valid email.')
          const message = i.message.trim()
          if (message.length < 10) return fail('Write a message of at least 10 characters.')
          if (message.length > 2000) return fail('Messages are limited to 2,000 characters.')
          if (get().inquiries.some((x) => x.propertyId === p.id && !x.replied && x.fromEmail.toLowerCase() === from.email.toLowerCase() && x.message.trim() === message)) return fail('You already sent this message. The agent will reply soon.')
          const id = uid('i')
          set((s) => ({ inquiries: [{ id, propertyId: p.id, fromName: from.name, fromEmail: from.email, fromUserId: from.id, fromPhone: from.phone || undefined, message, at: now(), replied: false }, ...s.inquiries] }))
          const agent = isWorkingAgent(user(p.agentId)) ? user(p.agentId) : undefined
          // the conversation and the CRM lead are created silently: the inquiry itself is the one alert the agent gets
          if (u && agent) postMessage(openThread(u.id, agent.id, p.title, p.id), u, message, true)
          if (agent) {
            const existing = get().leads.find((l) => l.email.toLowerCase() === from.email.toLowerCase() && l.agentId === agent.id && l.stage !== 'Closed')
            if (existing) {
              set((s) => ({ leads: s.leads.map((l) => (l.id === existing.id ? { ...l, updatedAt: now(), propertyId: p.id, phone: l.phone || from.phone, notes: [{ id: uid('n'), text: `New inquiry about ${p.title}: "${message.slice(0, 120)}"`, at: now(), by: 'System' }, ...l.notes] } : l)) }))
            } else {
              insertLead({
                name: from.name, email: from.email, phone: from.phone, source: 'Website', budget: p.price, intent: p.listingType === 'rent' ? 'Rent' : 'Buy',
                preferredCity: p.city, timeline: '1-3 months', preApproved: false, stage: 'New Lead', priority: 'Medium', score: 50, agentId: agent.id, propertyId: p.id,
              }, `Inquiry about ${p.title}: "${message.slice(0, 120)}"`, true)
            }
          }
          emit('inquiry.new', [agent?.id, p.sellerId], 'New property inquiry', `${from.name} asked about ${p.title}.`, { ref: id, propertyId: p.id })
          return ok('Message sent to the agent', id)
        },
        replyInquiry: (id, text) => {
          const u = requireUser(); if (isRes(u)) return u
          const inq = get().inquiries.find((x) => x.id === id)
          const p = prop(inq?.propertyId)
          if (!inq || !p) return fail('Inquiry not found.')
          if (!canManageProperty(get().users, u, p)) return fail('You can only reply to inquiries on your listings.')
          if (text.trim().length < 2) return fail('Write a reply first.')
          if (inq.fromUserId && user(inq.fromUserId)?.active) postMessage(openThread(u.id, inq.fromUserId, p.title, p.id), u, text.trim().slice(0, 2000))
          set((s) => ({ inquiries: s.inquiries.map((x) => (x.id === id ? { ...x, replied: true, repliedBy: u.name, repliedAt: now() } : x)) }))
          return ok(inq.fromUserId ? 'Reply sent to the buyer\'s inbox' : 'Marked as replied (guest inquiry, reply by email)')
        },
        startThread: (otherUserId, subject, text, propertyId) => {
          const u = requireUser(); if (isRes(u)) return u
          const other = user(otherUserId)
          if (!other || other.id === u.id) return fail('Recipient not found.')
          const p = prop(propertyId)
          if (propertyId && (!p || !canViewProperty(get().users, u, p))) return fail('This listing is not available.')
          if (!canMessage(get(), u, other)) return fail('You can only message people you are working with.')
          const body = text.trim()
          if (!body) return fail('Message is empty.')
          if (body.length > 2000) return fail('Messages are limited to 2,000 characters.')
          const t = openThread(u.id, other.id, subject, propertyId)
          postMessage(t, u, body)
          return ok('Message sent', t.id)
        },
        sendMessage: (threadId, text) => {
          const u = requireUser(); if (isRes(u)) return u
          const t = get().threads.find((x) => x.id === threadId)
          if (!t || !t.participantIds.includes(u.id)) return fail('Conversation not found.')
          if (!t.participantIds.some((id) => id !== u.id && user(id)?.active)) return fail('This person\'s account is no longer active.')
          const body = text.trim()
          if (!body) return fail('Message is empty.')
          if (body.length > 2000) return fail('Messages are limited to 2,000 characters.')
          postMessage(t, u, body)
          return ok('Message sent', threadId)
        },
        markThreadRead: (threadId) => {
          const u = me()
          if (!u) return
          const t = get().threads.find((x) => x.id === threadId)
          if (!t?.participantIds.includes(u.id)) return
          // reading the conversation also clears its alert
          if (get().notifications.some((n) => n.userId === u.id && !n.read && n.event === 'message.new' && n.ref === threadId)) set((s) => ({ notifications: s.notifications.map((n) => (n.userId === u.id && n.event === 'message.new' && n.ref === threadId ? { ...n, read: true } : n)) }))
          if (!get().messages.some((m) => m.threadId === threadId && !m.readBy.includes(u.id))) return
          set((s) => ({ messages: s.messages.map((m) => (m.threadId === threadId && !m.readBy.includes(u.id) ? { ...m, readBy: [...m.readBy, u.id] } : m)) }))
        },

        /* ================= LEADS ================= */
        addLead: (l) => {
          const u = requireUser(); if (isRes(u)) return u
          if (u.role !== 'agent' && u.role !== 'admin') return fail('Only agents and administrators work with leads.')
          if (!isWorkingAgent(user(l.agentId))) return fail('Assign the lead to a valid agent.')
          if (l.name.trim().length < 2) return fail('Enter the lead\'s name.')
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(l.email)) return fail('Enter a valid email.')
          if (!canManageLead(get().users, u, { ...l, id: '', notes: [], communications: [], createdAt: '', updatedAt: '' })) return fail('You can only create leads for yourself or your team.')
          const p = prop(l.propertyId)
          if (l.propertyId && (!p || !canViewProperty(get().users, u, p))) return fail('That property is not available to you.')
          if (get().leads.some((x) => x.email.toLowerCase() === l.email.toLowerCase() && x.agentId === l.agentId && x.stage !== 'Closed')) return fail('This contact already has an open lead with that agent.')
          return ok('Lead created', insertLead({ ...l, stage: 'New Lead' }, `Lead created (source: ${l.source}).`, false))
        },
        updateLead: (id, patch) => {
          const u = requireUser(); if (isRes(u)) return u
          const l = get().leads.find((x) => x.id === id)
          if (!l) return fail('Lead not found.')
          if (!canManageLead(get().users, u, l)) return fail('You can only edit your own (or your team\'s) leads.')
          if (patch.email !== undefined && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(patch.email)) return fail('Enter a valid email.')
          const pp = prop(patch.propertyId)
          if (patch.propertyId && patch.propertyId !== l.propertyId && (!pp || !canViewProperty(get().users, u, pp))) return fail('That property is not available to you.')
          const clean: Partial<Lead> = {}
          ;(['name', 'email', 'phone', 'source', 'budget', 'intent', 'preferredCity', 'timeline', 'preApproved', 'priority', 'score', 'propertyId'] as const).forEach((k) => { if (k in patch) (clean as Record<string, unknown>)[k] = patch[k] })
          set((s) => ({ leads: s.leads.map((x) => (x.id === id ? { ...x, ...clean, updatedAt: now() } : x)) }))
          return ok('Lead updated')
        },
        deleteLead: (id) => {
          const u = requireUser(); if (isRes(u)) return u
          const l = get().leads.find((x) => x.id === id)
          if (!l) return fail('Lead not found.')
          if (!canManageLead(get().users, u, l)) return fail('You can only delete your own leads.')
          set((s) => ({ leads: s.leads.filter((x) => x.id !== id), followUps: s.followUps.filter((f) => f.leadId !== id) }))
          get().audit('Deleted lead', l.name, 'crm', 'warning')
          return ok('Lead deleted')
        },
        moveLead: (id, stage) => {
          const u = requireUser(); if (isRes(u)) return u
          const l = get().leads.find((x) => x.id === id)
          if (!l) return fail('Lead not found.')
          if (!canManageLead(get().users, u, l)) return fail('You can only move your own (or your team\'s) leads.')
          if (!canMoveLead(l.stage, stage)) return fail(l.stage === 'Closed' ? 'Closed deals can only be reopened to Negotiation.' : `Leads move forward one stage at a time (${l.stage} → next stage).`)
          set((s) => ({
            leads: s.leads.map((x) =>
              x.id === id ? { ...x, stage, updatedAt: now(), closedValue: stage === 'Closed' ? x.closedValue ?? x.budget : x.closedValue, notes: [{ id: uid('n'), text: `Stage changed: ${x.stage} → ${stage}`, at: now(), by: u.name }, ...x.notes] } : x,
            ),
          }))
          // stage-driven follow-up tasks (idempotent)
          const plan: Partial<Record<LeadStage, [string, FollowUp['channel'], number]>> = {
            Contacted: [`Send matching listings to ${l.name}`, 'Email', 1],
            Qualified: [`Schedule viewings with ${l.name}`, 'Call', 2],
            'Property Viewing': [`Viewing debrief with ${l.name}`, 'Call', 1],
            Offer: [`Check offer status for ${l.name}`, 'Call', 1],
            Negotiation: [`Review counter-offer with ${l.name}`, 'Meeting', 0],
            Closed: [`Closing gift & review request: ${l.name}`, 'Email', 3],
          }
          const step = plan[stage]
          if (step) autoFollowUp(id, l.agentId, step[0], step[1], step[2])
          get().audit(`Moved lead to ${stage}`, l.name, 'crm')
          return ok(`${l.name} → ${stage}`)
        },
        reassignLead: (id, agentId) => {
          const u = requireUser(); if (isRes(u)) return u
          const l = get().leads.find((x) => x.id === id)
          const agent = user(agentId)
          if (!l || !agent || !isWorkingAgent(agent)) return fail('Lead or agent not found.')
          if (l.agentId === agentId) return fail(`${agent.name} already has this lead.`)
          if (get().leads.some((x) => x.id !== id && x.agentId === agentId && x.stage !== 'Closed' && x.email.toLowerCase() === l.email.toLowerCase())) return fail(`${agent.name} already has an open lead for this contact.`)
          const scope = managedAgentIds(get().users, u)
          if (!(u.role === 'admin' || (u.isBroker && scope !== 'all' && scope.includes(l.agentId) && scope.includes(agentId)))) return fail('Only the managing broker or an administrator can reassign leads.')
          set((s) => ({
            leads: s.leads.map((x) => (x.id === id ? { ...x, agentId, updatedAt: now(), notes: [{ id: uid('n'), text: `Reassigned to ${agent.name}`, at: now(), by: u.name }, ...x.notes] } : x)),
            followUps: s.followUps.map((f) => (f.leadId === id && !f.done ? { ...f, agentId } : f)),
          }))
          emit('lead.assigned', [agentId], 'Lead assigned to you', `${l.name} was assigned to you by ${u.name}.`, { ref: id, link: `/dashboard/leads/${id}` })
          get().audit('Reassigned lead', `${l.name} → ${agent.name}`, 'crm')
          return ok(`Assigned to ${agent.name}`)
        },
        addLeadNote: (id, text) => {
          const u = requireUser(); if (isRes(u)) return u
          const l = get().leads.find((x) => x.id === id)
          if (!l || !canManageLead(get().users, u, l)) return fail('Lead not found.')
          if (!text.trim()) return fail('Note is empty.')
          set((s) => ({ leads: s.leads.map((x) => (x.id === id ? { ...x, updatedAt: now(), notes: [{ id: uid('n'), text: text.trim(), at: now(), by: u.name }, ...x.notes] } : x)) }))
          return ok('Note added')
        },
        addCommunication: (id, channel, summary) => {
          const u = requireUser(); if (isRes(u)) return u
          const l = get().leads.find((x) => x.id === id)
          if (!l || !canManageLead(get().users, u, l)) return fail('Lead not found.')
          if (!summary.trim()) return fail('Add a summary.')
          set((s) => ({ leads: s.leads.map((x) => (x.id === id ? { ...x, updatedAt: now(), communications: [{ id: uid('c'), channel, summary: summary.trim(), at: now() }, ...x.communications] } : x)) }))
          return ok('Communication logged')
        },

        /* ================= APPOINTMENTS ================= */
        isSlotTaken: (agentId, date, time, ignoreId) =>
          get().appointments.some((a) => a.agentId === agentId && a.date === date && a.time === time && a.id !== ignoreId && ACTIVE_APPT.includes(a.status)),
        requestAppointment: (a) => {
          const u = requireUser(); if (isRes(u)) return u
          const p = prop(a.propertyId)
          if (!p || !['Active', 'Pending'].includes(p.status)) return fail('Viewings can only be booked for active listings.')
          const buyer = user(a.buyerId)
          if (u.role === 'buyer' && a.buyerId !== u.id) return fail('You can only book viewings for yourself.')
          if (u.role !== 'buyer' && !canManageProperty(get().users, u, p)) return fail('Only the buyer or the listing team can book this viewing.')
          if (!buyer || buyer.role !== 'buyer' || !buyer.active) return fail('Choose an active Buyer/Tenant.')
          if (u.role !== 'buyer' && !clientBuyerIds(get(), u).has(buyer.id)) return fail('You can only book for buyers you are already working with.')
          if (a.agentId !== p.agentId) return fail('Viewings are booked with the listing agent.')
          if (!isWorkingAgent(user(p.agentId))) return fail('This home has no available agent right now. Please try again later.')
          if (!TIME_SLOTS.includes(a.time)) return fail('Choose one of the available time slots.')
          if (a.date <= today()) return fail('Viewings must be booked at least one day in advance.')
          if (new Date(a.date + 'T12:00').getDay() === 0) return fail('Agents are unavailable on Sundays.')
          if (get().appointments.some((x) => x.buyerId === a.buyerId && x.propertyId === a.propertyId && ACTIVE_APPT.includes(x.status))) return fail('You already have an upcoming viewing for this property. Reschedule it instead.')
          if (get().appointments.some((x) => x.buyerId === a.buyerId && x.date === a.date && x.time === a.time && ACTIVE_APPT.includes(x.status))) return fail('You already have another viewing at that time.')
          if (get().isSlotTaken(a.agentId, a.date, a.time)) return fail('That time slot is already booked for this agent. Please choose another.')
          if (p.listingType === 'sale' && !get().activeAgreement(a.buyerId, a.agentId)) return fail(`Sign a written buyer agreement with ${userName(a.agentId)} before touring. US brokerages require it since August 17, 2024.`)
          ensureLead(buyer, a.agentId, p, 'Website', `Viewing requested for ${p.title} on ${a.date} at ${a.time}.`)
          const id = uid('a')
          set((s) => ({ appointments: [{ ...a, id, status: 'Requested', createdAt: now() }, ...s.appointments] }))
          const when = `${a.date} at ${a.time}`
          emit('viewing.requested', [a.agentId], 'Viewing requested', `${buyer.name} wants to visit ${p.title} on ${when}. Confirm or decline.`, { ref: id, propertyId: p.id })
          emit('viewing.booked', [buyer.id], 'Viewing booked for you', `${u.name} booked a visit to ${p.title} on ${when}.`, { ref: id, propertyId: p.id })
          const lead = get().leads.find((l) => l.email.toLowerCase() === buyer.email.toLowerCase() && l.agentId === a.agentId && l.stage === 'Qualified')
          if (lead) {
            set((s) => ({ leads: s.leads.map((x) => (x.id === lead.id ? { ...x, stage: 'Property Viewing', updatedAt: now(), notes: [{ id: uid('n'), text: 'Stage changed: Qualified → Property Viewing (viewing requested)', at: now(), by: 'System' }, ...x.notes] } : x)) }))
          }
          get().audit('Requested viewing', p.title, 'appointment')
          return ok('Viewing requested', id)
        },
        setAppointmentStatus: (id, status) => {
          const u = requireUser(); if (isRes(u)) return u
          const a = get().appointments.find((x) => x.id === id)
          if (!a) return fail('Appointment not found.')
          const p = prop(a.propertyId)
          if (!canSetAppointmentStatus(get().users, u, a, status, p)) {
            if (!isAppointmentParty(get().users, u, a, p)) return fail('You are not part of this appointment.')
            if (['Confirmed', 'Declined', 'Completed'].includes(status) && !canHostAppointment(get().users, u, a, p)) return fail('Only the agent can confirm, decline or complete viewings.')
            return fail(`A ${a.status.toLowerCase()} viewing can't be marked ${status.toLowerCase()}.`)
          }
          if (status === 'Completed' && a.date > today()) return fail('A viewing can only be completed on or after its date.')
          if (status === 'Confirmed' && a.date < today()) return fail('This date has passed. Reschedule the viewing instead.')
          if (status === 'Confirmed' && get().isSlotTaken(a.agentId, a.date, a.time, id)) return fail('This time clashes with another of your viewings. Reschedule it instead.')
          set((s) => ({ appointments: s.appointments.map((x) => (x.id === id ? { ...x, status } : x)) }))
          const title = p?.title ?? 'the property'
          {
            const meta = { ref: `${id}:${status}`, propertyId: a.propertyId }
            const when = `${a.date} at ${a.time}`
            if (status === 'Confirmed') {
              emit('viewing.confirmed', [a.buyerId], 'Viewing confirmed', `Your visit to ${title} on ${when} is confirmed.`, meta)
              emit('viewing.confirmed', [p?.sellerId], 'Viewing at your property', `A buyer will visit ${title} on ${when}.`, meta)
            } else if (status === 'Declined') emit('viewing.declined', [a.buyerId], 'Viewing declined', `The visit to ${title} on ${when} was declined. Choose another time.`, meta)
            // the owner only hears about a cancellation if they had been told about the visit
            else if (status === 'Cancelled') emit('viewing.changed', [a.buyerId, a.agentId, a.status === 'Confirmed' ? p?.sellerId : undefined], 'Viewing cancelled', `The visit to ${title} on ${when} was cancelled by ${u.name}.`, meta)
          }
          get().audit(`Appointment ${status.toLowerCase()}`, title, 'appointment')
          return ok(`Viewing ${status.toLowerCase()}`)
        },
        rescheduleAppointment: (id, date, time) => {
          const u = requireUser(); if (isRes(u)) return u
          const a = get().appointments.find((x) => x.id === id)
          if (!a) return fail('Appointment not found.')
          const p = prop(a.propertyId)
          if (!canSetAppointmentStatus(get().users, u, a, 'Rescheduled', p)) return fail(isAppointmentParty(get().users, u, a, p) ? `A ${a.status.toLowerCase()} viewing can't be rescheduled.` : 'You are not part of this appointment.')
          if (!TIME_SLOTS.includes(time)) return fail('Choose one of the available time slots.')
          if (date <= today()) return fail('Choose a future date.')
          if (new Date(date + 'T12:00').getDay() === 0) return fail('Agents are unavailable on Sundays.')
          if (date === a.date && time === a.time) return fail('Pick a different date or time.')
          if (get().isSlotTaken(a.agentId, date, time, id)) return fail('That slot conflicts with another booking for this agent.')
          set((s) => ({ appointments: s.appointments.map((x) => (x.id === id ? { ...x, date, time, status: 'Rescheduled' } : x)) }))
          emit('viewing.changed', [a.buyerId, a.agentId, a.status === 'Confirmed' ? p?.sellerId : undefined], 'Viewing rescheduled', `The visit to ${p?.title} moved to ${date} at ${time}. The agent must confirm the new time.`, { ref: `${id}:${date}T${time}`, propertyId: a.propertyId })
          get().audit('Rescheduled appointment', p?.title ?? id, 'appointment')
          return ok('Appointment rescheduled')
        },

        /* ================= OFFERS ================= */
        submitOffer: (propertyId, amount, message, terms) => {
          const u = requireUser(); if (isRes(u)) return u
          const p = prop(propertyId)
          if (!p) return fail('Listing not found.')
          if (u.role !== 'buyer') return fail('Only Buyer/Tenant accounts can submit offers.')
          if (p.listingType === 'rent') return fail('Rentals use a rental application instead of an offer.')
          if (p.status !== 'Active') return fail(`This listing is ${p.status.toLowerCase()} and not accepting offers.`)
          if (!Number.isFinite(amount) || amount < 1000) return fail('Enter a valid offer amount (at least $1,000).')
          if (amount > p.price * 2) return fail('Offer is more than double the list price; please check the amount.')
          if (message.length > 500) return fail('Keep the message under 500 characters.')
          if (get().offers.some((o) => o.propertyId === propertyId && o.buyerId === u.id && OPEN_OFFER.includes(o.status))) return fail('You already have an open offer on this property. Withdraw it or wait for a response.')
          if (!isWorkingAgent(user(p.agentId))) return fail('This home has no available agent right now. Please try again later.')
          if (!get().activeAgreement(u.id, p.agentId)) return fail(`Sign a written buyer agreement with ${userName(p.agentId)} before making an offer.`)
          const termErr = validateTerms(terms, amount, p)
          if (termErr) return fail(termErr)
          const id = uid('o')
          const offer: Offer = {
            id, propertyId, buyerId: u.id, sellerId: p.sellerId, agentId: p.agentId, amount, message, terms, status: 'Submitted', createdAt: now(), updatedAt: now(),
            history: [{ id: uid('oe'), at: now(), by: u.name, action: 'Submitted', amount, message: `${message ? message + ' · ' : ''}${describeTerms(terms)}` }],
          }
          set((s) => ({ offers: [offer, ...s.offers] }))
          emit('offer.new', [p.sellerId, p.agentId], 'New offer received', `${u.name} offered ${fmt$(amount)} on ${p.title}.`, { ref: id, propertyId })
          get().audit('Submitted offer', `${p.title}: ${fmt$(amount)}`, 'offer')
          const l = get().leads.find((x) => x.email.toLowerCase() === u.email.toLowerCase() && x.agentId === p.agentId && x.stage !== 'Closed')
          if (l && ['Property Viewing'].includes(l.stage)) set((s) => ({ leads: s.leads.map((x) => (x.id === l.id ? { ...x, stage: 'Offer', updatedAt: now(), notes: [{ id: uid('n'), text: 'Stage changed: Property Viewing → Offer (offer submitted)', at: now(), by: 'System' }, ...x.notes] } : x)) }))
          return ok('Offer submitted', id)
        },
        reviewOffer: (id) => {
          const u = requireUser(); if (isRes(u)) return u
          const o = get().offers.find((x) => x.id === id)
          if (!o) return fail('Offer not found.')
          if (!canDecideOffer(get().users, u, o, prop(o.propertyId))) return fail('Only the seller, listing agent or an admin can review offers.')
          if (!canOfferTransition(o.status, 'Under Review') || o.status !== 'Submitted') return fail('Only newly submitted offers can be marked under review.')
          set((s) => ({ offers: s.offers.map((x) => (x.id === id ? { ...x, status: 'Under Review', updatedAt: now(), history: [...x.history, { id: uid('oe'), at: now(), by: u.name, action: 'Under Review' }] } : x)) }))
          emit('offer.reviewing', [o.buyerId], 'Offer under review', `Your offer on ${propTitle(o.propertyId)} is being reviewed.`, { ref: id, propertyId: o.propertyId })
          return ok('Marked as under review')
        },
        acceptOffer: (id) => {
          const u = requireUser(); if (isRes(u)) return u
          const o = get().offers.find((x) => x.id === id)
          if (!o) return fail('Offer not found.')
          if (!canDecideOffer(get().users, u, o, prop(o.propertyId))) return fail('Only the seller, listing agent or an admin can accept offers.')
          if (o.status === 'Countered') return fail('This offer has a pending counter-offer; the buyer must respond first.')
          if (!canOfferTransition(o.status, 'Accepted')) return fail(`A ${o.status.toLowerCase()} offer can't be accepted.`)
          const p = prop(o.propertyId)
          if (!p || p.status !== 'Active') return fail('The listing is no longer active.')
          const competing = get().offers.filter((x) => x.propertyId === o.propertyId && x.id !== id && OPEN_OFFER.includes(x.status))
          set((s) => ({
            offers: s.offers.map((x) =>
              x.id === id ? { ...x, status: 'Accepted', updatedAt: now(), history: [...x.history, { id: uid('oe'), at: now(), by: u.name, action: 'Accepted', amount: x.amount }] }
              : competing.some((c) => c.id === x.id) ? { ...x, status: 'Rejected', updatedAt: now(), history: [...x.history, { id: uid('oe'), at: now(), by: 'System', action: 'Rejected', message: 'Another offer was accepted.' }] } : x,
            ),
            properties: s.properties.map((x) => (x.id === o.propertyId ? { ...x, status: 'Pending' } : x)),
          }))
          createDeal(o, o.amount)
          emit('offer.outbid', competing.map((c) => c.buyerId), 'Offer not accepted', `Another offer on ${p.title} was accepted.`, { ref: p.id, propertyId: p.id })
          get().audit('Accepted offer', `${p.title}: ${fmt$(o.amount)}`, 'offer')
          return ok(`Offer accepted${competing.length ? `; ${competing.length} competing offer(s) closed` : ''}. Property is now under contract (Pending).`)
        },
        rejectOffer: (id, message) => {
          const u = requireUser(); if (isRes(u)) return u
          const o = get().offers.find((x) => x.id === id)
          if (!o) return fail('Offer not found.')
          if (!canDecideOffer(get().users, u, o, prop(o.propertyId))) return fail('Only the seller, listing agent or an admin can reject offers.')
          if (o.status === 'Countered') return fail('Waiting on the buyer\'s response to your counter-offer.')
          if (!canOfferTransition(o.status, 'Rejected')) return fail(`A ${o.status.toLowerCase()} offer can't be rejected.`)
          set((s) => ({ offers: s.offers.map((x) => (x.id === id ? { ...x, status: 'Rejected', updatedAt: now(), history: [...x.history, { id: uid('oe'), at: now(), by: u.name, action: 'Rejected', message }] } : x)) }))
          emit('offer.declined', [o.buyerId], 'Offer declined', `Your offer on ${propTitle(o.propertyId)} was declined.${message ? ` "${message}"` : ''}`, { ref: id, propertyId: o.propertyId })
          emit('offer.declined', [o.sellerId, prop(o.propertyId)?.agentId], 'Offer declined', `${u.name} declined the ${fmt$(o.amount)} offer on ${propTitle(o.propertyId)}.`, { ref: id, propertyId: o.propertyId })
          get().audit('Rejected offer', propTitle(o.propertyId), 'offer')
          return ok('Offer rejected')
        },
        counterOffer: (id, amount, message) => {
          const u = requireUser(); if (isRes(u)) return u
          const o = get().offers.find((x) => x.id === id)
          if (!o) return fail('Offer not found.')
          if (!canDecideOffer(get().users, u, o, prop(o.propertyId))) return fail('Only the seller, listing agent or an admin can counter.')
          if (!['Submitted', 'Under Review'].includes(o.status)) return fail(`A ${o.status.toLowerCase()} offer can't be countered.`)
          const p = prop(o.propertyId)
          if (!Number.isFinite(amount) || amount < 1000) return fail('Enter a valid counter amount.')
          if (amount === o.amount) return fail('A counter must differ from the buyer\'s offer; accept it instead.')
          if (p && amount > p.price * 1.5) return fail('Counter is far above the list price; please check the amount.')
          set((s) => ({ offers: s.offers.map((x) => (x.id === id ? { ...x, status: 'Countered', counterAmount: amount, updatedAt: now(), history: [...x.history, { id: uid('oe'), at: now(), by: u.name, action: 'Countered', amount, message }] } : x)) }))
          emit('offer.countered', [o.buyerId], 'Counter-offer received', `Counter of ${fmt$(amount)} on ${propTitle(o.propertyId)}. Accept or decline it.`, { ref: id, propertyId: o.propertyId })
          emit('offer.countered', [o.sellerId, p?.agentId], 'Counter-offer sent', `${u.name} countered the offer on ${propTitle(o.propertyId)} at ${fmt$(amount)}.`, { ref: id, propertyId: o.propertyId })
          get().audit('Countered offer', `${propTitle(o.propertyId)}: ${fmt$(amount)}`, 'offer')
          const buyer = get().users.find((x) => x.id === o.buyerId)
          const l = buyer && get().leads.find((x) => x.email.toLowerCase() === buyer.email.toLowerCase() && x.agentId === o.agentId && x.stage === 'Offer')
          if (l) set((s) => ({ leads: s.leads.map((x) => (x.id === l.id ? { ...x, stage: 'Negotiation', updatedAt: now(), notes: [{ id: uid('n'), text: 'Stage changed: Offer → Negotiation (counter-offer sent)', at: now(), by: 'System' }, ...x.notes] } : x)) }))
          return ok('Counter-offer sent')
        },
        buyerRespondCounter: (id, accept) => {
          const u = requireUser(); if (isRes(u)) return u
          const o = get().offers.find((x) => x.id === id)
          if (!o) return fail('Offer not found.')
          if (o.buyerId !== u.id) return fail('Only the buyer can respond to this counter-offer.')
          if (o.status !== 'Countered') return fail('There is no pending counter-offer.')
          const p = prop(o.propertyId)
          if (accept) {
            if (!p || p.status !== 'Active') return fail('The listing is no longer active.')
            const competing = get().offers.filter((x) => x.propertyId === o.propertyId && x.id !== id && OPEN_OFFER.includes(x.status))
            set((s) => ({
              offers: s.offers.map((x) =>
                x.id === id ? { ...x, status: 'Accepted', amount: x.counterAmount ?? x.amount, updatedAt: now(), history: [...x.history, { id: uid('oe'), at: now(), by: u.name, action: 'Buyer accepted counter', amount: x.counterAmount }] }
                : competing.some((c) => c.id === x.id) ? { ...x, status: 'Rejected', updatedAt: now(), history: [...x.history, { id: uid('oe'), at: now(), by: 'System', action: 'Rejected', message: 'Another offer was accepted.' }] } : x,
              ),
              properties: s.properties.map((x) => (x.id === o.propertyId ? { ...x, status: 'Pending' } : x)),
            }))
            createDeal(o, o.counterAmount ?? o.amount)
            emit('offer.outbid', competing.map((c) => c.buyerId), 'Offer not accepted', `Another offer on ${p.title} was accepted.`, { ref: p.id, propertyId: p.id })
          } else {
            set((s) => ({ offers: s.offers.map((x) => (x.id === id ? { ...x, status: 'Rejected', updatedAt: now(), history: [...x.history, { id: uid('oe'), at: now(), by: u.name, action: 'Buyer declined counter' }] } : x)) }))
            emit('offer.declined', [o.sellerId, p?.agentId], 'Counter-offer declined', `${u.name} declined the counter on ${propTitle(o.propertyId)}.`, { ref: id, propertyId: o.propertyId })
          }
          get().audit(accept ? 'Accepted counter-offer' : 'Declined counter-offer', propTitle(o.propertyId), 'offer')
          return ok(accept ? `Accepted at ${fmt$(o.counterAmount ?? o.amount)}` : 'Counter-offer declined')
        },
        withdrawOffer: (id) => {
          const u = requireUser(); if (isRes(u)) return u
          const o = get().offers.find((x) => x.id === id)
          if (!o) return fail('Offer not found.')
          if (o.buyerId !== u.id) return fail('Only the buyer can withdraw this offer.')
          if (!canOfferTransition(o.status, 'Withdrawn')) return fail('This offer is already closed.')
          set((s) => ({ offers: s.offers.map((x) => (x.id === id ? { ...x, status: 'Withdrawn', updatedAt: now(), history: [...x.history, { id: uid('oe'), at: now(), by: u.name, action: 'Withdrawn' }] } : x)) }))
          emit('offer.withdrawn', [o.sellerId, prop(o.propertyId)?.agentId], 'Offer withdrawn', `${u.name} withdrew their offer on ${propTitle(o.propertyId)}.`, { ref: id, propertyId: o.propertyId })
          get().audit('Withdrew offer', propTitle(o.propertyId), 'offer')
          return ok('Offer withdrawn')
        },

        /* ================= BUYER AGREEMENTS ================= */
        activeAgreement: (buyerId, agentId) => get().agreements.find((a) => a.buyerId === buyerId && a.agentId === agentId && a.status === 'Active' && a.expiresAt >= today()),
        signBuyerAgreement: (agentId, signedName) => {
          const u = requireUser(); if (isRes(u)) return u
          if (u.role !== 'buyer') return fail('Only Buyer/Tenant accounts sign buyer agreements.')
          const agent = get().users.find((x) => x.id === agentId)
          if (!isWorkingAgent(agent)) return fail('This agent is not available.')
          if (signedName.trim().toLowerCase() !== u.name.trim().toLowerCase()) return fail(`Type your full name exactly as on your account (${u.name}) to sign.`)
          if (get().activeAgreement(u.id, agentId)) return fail(`You already have an active agreement with ${agent!.name}.`)
          const a: BuyerAgreement = { id: uid('ba'), buyerId: u.id, agentId, kind: 'Non-exclusive touring agreement', feePct: agent!.buyerFeePct ?? 2.5, signedName: signedName.trim(), signedAt: now(), expiresAt: isoDate(addDays(90)), status: 'Active' }
          set((s) => ({ agreements: [a, ...s.agreements] }))
          ensureLead(u, agentId, undefined, 'Website', `Signed a buyer agreement (${a.feePct}% fee, expires ${a.expiresAt}).`)
          emit('agreement.signed', [agentId], 'Buyer agreement signed', `${u.name} signed a non-exclusive buyer agreement with you (${a.feePct}% fee).`, { ref: a.id })
          get().audit('Signed buyer agreement', `${u.name} ↔ ${agent!.name}`, 'crm')
          return ok('Buyer agreement signed', a.id)
        },
        endBuyerAgreement: (id) => {
          const u = requireUser(); if (isRes(u)) return u
          const a = get().agreements.find((x) => x.id === id)
          if (!a || a.status !== 'Active') return fail('Agreement not found.')
          if (!(u.role === 'admin' || u.id === a.buyerId || u.id === a.agentId)) return fail('Only the buyer or the agent can end this agreement.')
          set((s) => ({ agreements: s.agreements.map((x) => (x.id === id ? { ...x, status: 'Ended' } : x)) }))
          emit('agreement.ended', [a.buyerId, a.agentId], 'Buyer agreement ended', `The buyer agreement between ${userName(a.buyerId)} and ${userName(a.agentId)} was ended by ${u.name}.`, { ref: id })
          get().audit('Ended buyer agreement', `${userName(a.buyerId)} ↔ ${userName(a.agentId)}`, 'crm')
          return ok('Agreement ended')
        },

        /* ================= CLOSING TRACKER ================= */
        completeDealStep: (dealId, key, note) => {
          const u = requireUser(); if (isRes(u)) return u
          const d = get().deals.find((x) => x.id === dealId)
          if (!d) return fail('Deal not found.')
          if (d.status !== 'Under Contract') return fail(`This deal is already ${d.status.toLowerCase()}.`)
          const p = prop(d.propertyId)
          if (!canRunDeal(get().users, u, d, p)) return fail('Only the listing agent (or an administrator) updates the closing checklist.')
          const next = d.steps.find((st) => st.status === 'Pending')
          if (!next || next.key !== key) return fail(next ? `Complete "${next.label}" first. Closing steps happen in order.` : 'All steps are complete.')
          const isLast = d.steps.filter((st) => st.status === 'Pending').length === 1
          set((s) => ({
            deals: s.deals.map((x) => (x.id === dealId ? { ...x, steps: x.steps.map((st) => (st.key === key ? { ...st, status: 'Done', doneAt: now(), by: u.name, note: note?.trim() || undefined } : st)), ...(isLast ? { status: 'Closed' as const, closedAt: now() } : {}) } : x)),
          }))
          emit(isLast ? 'deal.closed' : 'deal.step', [d.buyerId, d.sellerId, d.agentId], isLast ? 'Closed: congratulations!' : 'Closing step completed', isLast ? `${propTitle(d.propertyId)} closed at ${fmt$(d.price)}.` : `${propTitle(d.propertyId)}: ${next.label}.`, { ref: dealId, propertyId: d.propertyId })
          get().audit(`Closing step done: ${next.label}`, propTitle(d.propertyId), 'deal')
          if (isLast) {
            if (p) closeOpenActivity(p, 'it has been sold.', d.buyerId)
            const buyer = get().users.find((x) => x.id === d.buyerId)
            set((s) => ({
              properties: s.properties.map((x) => (x.id === d.propertyId ? { ...x, status: 'Sold' } : x)),
              users: s.users.map((x) => (x.id === d.agentId ? { ...x, dealsClosed: (x.dealsClosed ?? 0) + 1 } : x)),
              leads: s.leads.map((l) => (buyer && l.email.toLowerCase() === buyer.email.toLowerCase() && l.agentId === d.agentId && l.stage !== 'Closed'
                ? { ...l, stage: 'Closed', closedValue: d.price, updatedAt: now(), notes: [{ id: uid('n'), text: `Closed: ${propTitle(d.propertyId)} at ${fmt$(d.price)}`, at: now(), by: 'System' }, ...l.notes] } : l)),
            }))
            get().audit('Deal closed: property sold', `${propTitle(d.propertyId)}: ${fmt$(d.price)}`, 'deal')
            return ok('Deal closed. The property is marked Sold.')
          }
          return ok(`Done: ${next.label}`)
        },
        failDealStep: (dealId, key, note) => {
          const u = requireUser(); if (isRes(u)) return u
          const d = get().deals.find((x) => x.id === dealId)
          if (!d || d.status !== 'Under Contract') return fail('This deal is not active.')
          const st = d.steps.find((x) => x.key === key)
          if (!st || st.status !== 'Pending') return fail('Step not found.')
          if (!st.contingency) return fail('Only a contingency (inspection, appraisal or financing) can fail the deal with an earnest-money refund. Use "Cancel deal" otherwise.')
          if (!(u.id === d.buyerId || canRunDeal(get().users, u, d, prop(d.propertyId)))) return fail('Only the buyer, the agent or an administrator can invoke a contingency.')
          if (!note.trim()) return fail('Explain what happened (e.g. "Appraisal came in $40,000 low").')
          set((s) => ({ deals: s.deals.map((x) => (x.id === dealId ? { ...x, steps: x.steps.map((y) => (y.key === key ? { ...y, status: 'Failed', doneAt: now(), by: u.name, note: note.trim() } : y)) } : x)) }))
          return closeDeal(d, `${st.label.split(' ')[0]} contingency not met: ${note.trim()}`, true, u.name)
        },
        cancelDeal: (dealId, reason) => {
          const u = requireUser(); if (isRes(u)) return u
          const d = get().deals.find((x) => x.id === dealId)
          if (!d || d.status !== 'Under Contract') return fail('This deal is not active.')
          if (!(u.id === d.sellerId || u.id === d.buyerId || canRunDeal(get().users, u, d, prop(d.propertyId)))) return fail('Only a party to the deal can cancel it.')
          if (reason.trim().length < 5) return fail('Give a reason for cancelling.')
          return closeDeal(d, reason.trim(), false, u.name)
        },

        /* ================= DOCUMENTS ================= */
        addDocument: (d) => {
          const u = requireUser(); if (isRes(u)) return u
          if (d.ownerId !== u.id) return fail('Documents are uploaded under your own account.')
          if (!DOC_EXT.test(d.name) || (d.mime && d.mime !== 'application/octet-stream' && !DOC_TYPES[d.mime])) return fail('Unsupported file type. Allowed: PDF, TXT, JPG, PNG, WebP, DOC, DOCX.')
          if (d.dataUrl && !/^data:(application\/(pdf|msword|octet-stream|vnd\.openxmlformats)|text\/plain|image\/(jpeg|png|webp))/.test(d.dataUrl)) return fail('This file content is not allowed.')
          if (!(d.size > 0)) return fail('The file is empty.')
          if (!/^[a-f0-9]{64}$/.test(d.hash)) return fail('Document fingerprint is missing; please re-upload.')
          if (d.size > get().config.maxUploadMb * 1048576) return fail(`File exceeds the ${get().config.maxUploadMb} MB limit.`)
          if (d.propertyId) {
            const p = prop(d.propertyId)
            const related = p && (canManageProperty(get().users, u, p) || get().offers.some((o) => o.propertyId === p.id && o.buyerId === u.id) || get().leases.some((l) => l.propertyId === p.id && l.tenantId === u.id) || get().appointments.some((a) => a.propertyId === p.id && a.buyerId === u.id))
            if (!related) return fail('You can only attach documents to properties you are involved with.')
          }
          const dup = get().documents.find((x) => x.hash === d.hash && x.ownerId === u.id)
          if (dup) return fail(`This exact file is already registered as "${dup.name}".`)
          const id = uid('d')
          const tx = simulatedTxFromHash(d.hash)
          const doc: DocRecord = { ...d, visibleTo: [...new Set<Role>([...d.visibleTo, 'admin'])], id, uploadedAt: now(), status: 'Registered', reviewStatus: 'Pending Review', simulatedTx: tx.tx, simulatedBlock: tx.block, history: [{ id: uid('v'), at: now(), by: u.name, result: 'Registered', hash: d.hash }] }
          set((s) => ({ documents: [doc, ...s.documents] }))
          get().audit('Registered document hash', d.name, 'document')
          emit('document.uploaded', admins(), 'Document awaiting review', `${u.name} uploaded ${d.name} (${d.category}).`, { ref: id, propertyId: d.propertyId })
          return ok('Document uploaded and fingerprinted', id)
        },
        reviewDocument: (id, status, note) => {
          const u = requireUser(); if (isRes(u)) return u
          if (u.role !== 'admin') return fail('Only administrators review documents.')
          const d = get().documents.find((x) => x.id === id)
          if (!d) return fail('Document not found.')
          if (status === 'Rejected' && !note?.trim()) return fail('Add a note explaining the rejection.')
          set((s) => ({ documents: s.documents.map((x) => (x.id === id ? { ...x, reviewStatus: status, reviewNote: note?.trim() || undefined, reviewedBy: u.name } : x)) }))
          emit('document.reviewed', [d.ownerId], `Document ${status.toLowerCase()}`, `${d.name} was ${status.toLowerCase()} by an administrator${note?.trim() ? `: ${note.trim()}` : '.'}`, { ref: `${id}:${status}`, propertyId: d.propertyId })
          get().audit(`Document review: ${status}`, d.name, 'admin')
          return ok(`Document ${status.toLowerCase()}`)
        },
        recordVerification: (id, newHash, demo) => {
          const d = get().documents.find((x) => x.id === id)
          const u = me()
          if (!d || !u || !canViewDocument(get().users, u, d, docCtx(get(), u))) return 'Not Verified'
          const result: VerifyStatus = d.hash === newHash ? 'Verified' : 'Changed'
          // the "Test altered copy" button is a demonstration: it must not flag the real document or raise an alert
          if (demo) return result
          set((s) => ({ documents: s.documents.map((x) => (x.id === id ? { ...x, status: result, history: [{ id: uid('v'), at: now(), by: u.name, result, hash: newHash }, ...x.history] } : x)) }))
          get().audit(result === 'Verified' ? 'Document verified' : 'Document hash mismatch', d.name, 'document', result === 'Verified' ? 'info' : 'critical')
          if (result === 'Changed') emit('document.mismatch', [d.ownerId, ...admins()], 'Document integrity alert', `A file compared with ${d.name} did NOT match its registered fingerprint (checked by ${u.name}).`, { ref: id, propertyId: d.propertyId })
          return result
        },
        deleteDocument: (id) => {
          const u = requireUser(); if (isRes(u)) return u
          const d = get().documents.find((x) => x.id === id)
          if (!d) return fail('Document not found.')
          if (!canDeleteDocument(get().users, u, d, docCtx(get(), u))) return fail('Only the uploader or an admin can delete this document.')
          set((s) => ({ documents: s.documents.filter((x) => x.id !== id) }))
          get().audit('Deleted document', d.name, 'document', 'warning')
          return ok('Document deleted')
        },
        ensureSeedDocs: async () => {
          if (get().seededDocs) return
          set({ seededDocs: true })
          const docs: DocRecord[] = []
          for (const [i, d] of seedDocTexts.entries()) {
            const hash = await sha256Text(d.textContent ?? '')
            const tx = simulatedTxFromHash(hash)
            const size = new TextEncoder().encode(d.textContent ?? '').length
            const dataUrl = `data:text/plain;charset=utf-8,${encodeURIComponent(d.textContent ?? '')}`
            docs.push({ ...d, hash, size, dataUrl, status: 'Verified', reviewStatus: i === 4 ? 'Pending Review' : 'Approved', reviewedBy: i === 4 ? undefined : 'David Reynolds', simulatedTx: tx.tx, simulatedBlock: tx.block, history: [{ id: uid('v'), at: d.uploadedAt, by: 'System', result: 'Registered', hash }] })
          }
          set((s) => ({ documents: [...s.documents.filter((x) => !docs.some((y) => y.id === x.id)), ...docs] }))
        },

        /* ================= NOTIFICATIONS ================= */
        shareRecommendations: (buyerId, title, body) => {
          const u = requireUser(); if (isRes(u)) return u
          if (u.role !== 'agent' && u.role !== 'admin') return fail('Only agents and administrators can share recommendations.')
          if (!clientBuyerIds(get(), u).has(buyerId)) return fail('You can only share recommendations with your own clients.')
          emit('recommendation.shared', [buyerId], title, `${body} Shared by ${u.name}.`, { ref: u.id })
          return ok('Shared with the buyer')
        },
        broadcast: (target, title, body) => {
          const u = requireUser(); if (isRes(u)) return u
          if (u.role !== 'admin') return fail('Only administrators can send platform announcements.')
          if (title.trim().length < 3 || body.trim().length < 5) return fail('Add a title and a message.')
          const recipients = get().users.filter((x) => x.active && x.id !== u.id && (target === 'all' || x.role === target))
          if (!recipients.length) return fail('Nobody matches this audience.')
          emit('platform.announcement', recipients.map((r) => r.id), `📣 ${title.trim()}`, body.trim(), { ref: uid('an') })
          get().audit('Sent announcement', `${title} → ${target === 'all' ? 'all users' : roleLabel[target]} (${recipients.length})`, 'admin')
          return ok(`Announcement sent to ${recipients.length} user(s)`)
        },
        markRead: (id) => set((s) => ({ notifications: s.notifications.map((n) => (n.id === id && n.userId === s.currentUserId ? { ...n, read: true } : n)) })),
        markAllRead: () => {
          const u = get().currentUserId
          set((s) => ({ notifications: s.notifications.map((n) => (n.userId === u ? { ...n, read: true } : n)) }))
        },
        deleteNotification: (id) => {
          const u = get().currentUserId
          set((s) => ({ notifications: s.notifications.filter((n) => !(n.id === id && n.userId === u)) }))
        },

        /* ================= FOLLOW-UPS ================= */
        addFollowUp: (f) => {
          const u = requireUser(); if (isRes(u)) return u
          if (!(u.role === 'admin' || (u.role === 'agent' && (managedAgentIds(get().users, u) as string[]).includes(f.agentId)))) return fail('You can only create follow-ups for yourself or your team.')
          if (!f.title.trim()) return fail('Enter a title.')
          const fl = get().leads.find((l) => l.id === f.leadId)
          if (f.leadId && (!fl || !canManageLead(get().users, u, fl) || fl.agentId !== f.agentId)) return fail('You can only add reminders to your own leads.')
          if (!f.dueDate) return fail('Choose a due date.')
          // idempotent for agent-generated tasks: same lead + same title + still open → update instead of duplicating
          const dup = get().followUps.find((x) => !x.done && x.leadId === f.leadId && x.title === f.title)
          if (dup) {
            set((s) => ({ followUps: s.followUps.map((x) => (x.id === dup.id ? { ...x, ...f, id: dup.id, done: false } : x)) }))
            return ok('Existing reminder updated', dup.id)
          }
          const id = uid('f')
          set((s) => ({ followUps: [{ ...f, id, done: false }, ...s.followUps] }))
          if (f.leadId) set((s) => ({ leads: s.leads.map((l) => (l.id === f.leadId ? { ...l, updatedAt: now(), notes: [{ id: uid('n'), text: `Follow-up scheduled: ${f.title} (${f.dueDate})`, at: now(), by: f.createdBy === 'manual' ? u.name : 'Follow-Up Agent' }, ...l.notes] } : l)) }))
          return ok('Reminder scheduled', id)
        },
        toggleFollowUp: (id) => {
          const u = requireUser(); if (isRes(u)) return u
          const f = get().followUps.find((x) => x.id === id)
          if (!f) return fail('Reminder not found.')
          const scope = managedAgentIds(get().users, u)
          if (!(scope === 'all' || scope.includes(f.agentId))) return fail('Not your reminder.')
          set((s) => ({ followUps: s.followUps.map((x) => (x.id === id ? { ...x, done: !x.done } : x)) }))
          return ok(f.done ? 'Reopened' : 'Completed')
        },
        deleteFollowUp: (id) => {
          const u = requireUser(); if (isRes(u)) return u
          const f = get().followUps.find((x) => x.id === id)
          if (!f) return fail('Reminder not found.')
          const scope = managedAgentIds(get().users, u)
          if (!(scope === 'all' || scope.includes(f.agentId))) return fail('Not your reminder.')
          set((s) => ({ followUps: s.followUps.filter((x) => x.id !== id) }))
          return ok('Reminder deleted')
        },

        /* ================= RENTALS ================= */
        submitApplication: (a) => {
          const u = requireUser(); if (isRes(u)) return u
          if (u.role !== 'buyer') return fail('Only Buyer/Tenant accounts can apply for rentals.')
          const p = prop(a.propertyId)
          if (!p || p.listingType !== 'rent' || p.status !== 'Active') return fail('This rental is not accepting applications.')
          if (!(a.monthlyIncome > 0)) return fail('Enter your monthly income.')
          if (!a.moveInDate || a.moveInDate <= today()) return fail('Choose a future move-in date.')
          if (a.moveInDate < p.availableFrom) return fail(`This home is available from ${p.availableFrom}. Choose that date or later.`)
          if (!Number.isInteger(a.occupants) || a.occupants < 1 || a.occupants > 12) return fail('Occupants must be between 1 and 12.')
          if (a.hasPets && p.rental && !p.rental.petsAllowed) return fail('This home does not accept pets.')
          if (get().applications.some((x) => x.propertyId === a.propertyId && x.applicantId === u.id && x.status === 'Submitted')) return fail('You already have a pending application for this rental.')
          const id = uid('ra')
          set((s) => ({ applications: [{ ...a, id, applicantId: u.id, landlordId: p.sellerId, status: 'Submitted', createdAt: now() }, ...s.applications] }))
          if (isWorkingAgent(user(p.agentId))) ensureLead(u, p.agentId, p, 'Website', `Applied to rent ${p.title}.`)
          emit('rental.application', [p.sellerId, p.agentId], 'New rental application', `${u.name} applied for ${p.title}. Approve or decline.`, { ref: id, propertyId: p.id })
          get().audit('Submitted rental application', p.title, 'rental')
          return ok('Application submitted', id)
        },
        decideApplication: (id, approve) => {
          const u = requireUser(); if (isRes(u)) return u
          const a = get().applications.find((x) => x.id === id)
          if (!a) return fail('Application not found.')
          const p = prop(a.propertyId)
          if (!canManageRental(get().users, u, a, p)) return fail('Only the landlord or the assigned agent can decide on this application.')
          if (a.status !== 'Submitted') return fail('This application has already been decided.')
          if (!p) return fail('Listing not found.')
          if (!approve) {
            set((s) => ({ applications: s.applications.map((x) => (x.id === id ? { ...x, status: 'Declined', decidedAt: now() } : x)) }))
            emit('rental.declined', [a.applicantId], 'Application declined', `Your application for ${p.title} was declined.`, { ref: id, propertyId: p.id })
            get().audit('Declined rental application', p.title, 'rental')
            return ok('Application declined')
          }
          if (p.status !== 'Active') return fail(`This rental is ${p.status.toLowerCase()}, so a new lease can't start.`)
          if (!user(a.applicantId)?.active) return fail('The applicant\'s account is no longer active.')
          if (get().leases.some((l) => l.propertyId === p.id && (l.status === 'Active' || l.status === 'Upcoming'))) return fail('This property already has an active lease.')
          const start = a.moveInDate < today() ? today() : a.moveInDate
          const months = p.rental?.leaseMonths ?? 12
          const end = isoDate(addDays(-1, (() => { const d = new Date(start + 'T12:00'); d.setMonth(d.getMonth() + months); return d })()))
          const lease: Lease = { id: uid('ls'), propertyId: p.id, landlordId: p.sellerId, tenantId: a.applicantId, startDate: start, endDate: end, monthlyRent: p.price, deposit: p.rental?.deposit ?? p.price, dueDay: 1, status: start <= today() ? 'Active' : 'Upcoming', createdAt: now() }
          set((s) => ({ applications: s.applications.map((x) => (x.id === id ? { ...x, status: 'Approved', decidedAt: now(), leaseId: lease.id } : x)) }))
          startLease(lease, p)
          emit('rental.approved', [a.applicantId], 'Application approved', `You're approved for ${p.title}. Your lease starts ${start}.`, { ref: id, propertyId: p.id })
          emit('rental.approved', [p.sellerId, p.agentId], 'Rental application approved', `${u.name} approved ${userName(a.applicantId)} for ${p.title}. Lease starts ${start}.`, { ref: id, propertyId: p.id })
          get().audit('Approved rental application → lease created', p.title, 'rental')
          return ok('Approved: lease created and listing marked Rented', lease.id)
        },
        withdrawApplication: (id) => {
          const u = requireUser(); if (isRes(u)) return u
          const a = get().applications.find((x) => x.id === id)
          if (!a || a.applicantId !== u.id) return fail('Application not found.')
          if (a.status !== 'Submitted') return fail('Only pending applications can be withdrawn.')
          set((s) => ({ applications: s.applications.map((x) => (x.id === id ? { ...x, status: 'Withdrawn', decidedAt: now() } : x)) }))
          emit('rental.application_withdrawn', [a.landlordId, prop(a.propertyId)?.agentId], 'Application withdrawn', `${u.name} withdrew their application for ${propTitle(a.propertyId)}.`, { ref: id, propertyId: a.propertyId })
          return ok('Application withdrawn')
        },
        createLease: (l) => {
          const u = requireUser(); if (isRes(u)) return u
          const p = prop(l.propertyId)
          if (!p || p.listingType !== 'rent') return fail('Choose one of your rental properties.')
          if (!canManageRental(get().users, u, { landlordId: p.sellerId }, p)) return fail('Only the landlord or the assigned agent can create a lease for this property.')
          if (p.status !== 'Active' && p.status !== 'Rented') return fail('The rental must be approved and live before a lease can be created.')
          const tenant = get().users.find((x) => x.id === l.tenantId && x.role === 'buyer' && x.active)
          if (!tenant) return fail('Choose a registered Buyer/Tenant as the tenant.')
          if (!l.startDate || !l.endDate || l.endDate <= l.startDate) return fail('The lease end date must be after the start date.')
          if (!(l.monthlyRent > 0) || l.deposit < 0) return fail('Enter a valid rent and deposit.')
          if (!Number.isInteger(l.dueDay) || l.dueDay < 1 || l.dueDay > 28) return fail('Rent due day must be between 1 and 28.')
          const overlap = get().leases.some((x) => x.propertyId === p.id && (x.status === 'Active' || x.status === 'Upcoming') && !(l.endDate < x.startDate || l.startDate > x.endDate))
          if (overlap) return fail('Another lease already covers these dates for this property.')
          if (l.endDate < today()) return fail('This lease would already be over. Choose a later end date.')
          const status = l.startDate > today() ? 'Upcoming' : 'Active'
          const lease: Lease = { ...l, id: uid('ls'), landlordId: p.sellerId, status, createdAt: now() }
          set((s) => ({ applications: s.applications.map((x) => (x.propertyId === p.id && x.applicantId === tenant.id && x.status === 'Submitted' ? { ...x, status: 'Approved', decidedAt: now(), leaseId: lease.id } : x)) }))
          startLease(lease, p)
          emit('rental.approved', [tenant.id], 'Lease created', `${userName(p.sellerId)} added your lease for ${p.title}, starting ${l.startDate}.`, { ref: lease.id, propertyId: p.id })
          emit('rental.approved', [p.sellerId, p.agentId], 'Lease created', `${u.name} created a lease for ${tenant.name} at ${p.title}.`, { ref: lease.id, propertyId: p.id })
          get().audit('Created lease', `${p.title} · ${tenant.name}`, 'rental')
          return ok('Lease created', lease.id)
        },
        endLease: (id) => {
          const u = requireUser(); if (isRes(u)) return u
          const l = get().leases.find((x) => x.id === id)
          if (!l) return fail('Lease not found.')
          if (!(u.role === 'admin' || l.landlordId === u.id)) return fail('Only the landlord can end this lease.')
          if (l.status === 'Ended' || l.status === 'Terminated') return fail('This lease has already ended.')
          const over = today() > l.endDate ? l.endDate : today() < l.startDate ? l.startDate : today()
          set((s) => ({ leases: s.leases.map((x) => (x.id === id ? { ...x, status: 'Terminated', endDate: over } : x)) }))
          vacate(l.propertyId)
          emit('rental.lease_ended', [l.tenantId], 'Lease ended', `Your lease for ${propTitle(l.propertyId)} was ended by ${u.name}.`, { ref: id, propertyId: l.propertyId })
          emit('rental.lease_ended', [l.landlordId, prop(l.propertyId)?.agentId], 'Lease ended', `The lease for ${propTitle(l.propertyId)} was ended by ${u.name}. The listing is back in Draft.`, { ref: id, propertyId: l.propertyId })
          get().audit('Ended lease', propTitle(l.propertyId), 'rental', 'warning')
          return ok('Lease ended; listing moved to Draft so it can be re-listed')
        },
        recordRentPayment: (paymentId, method) => {
          const u = requireUser(); if (isRes(u)) return u
          const pay = get().rentPayments.find((x) => x.id === paymentId)
          const l = get().leases.find((x) => x.id === pay?.leaseId)
          if (!pay || !l) return fail('Payment record not found.')
          if (!(l.tenantId === u.id || canManageRental(get().users, u, l, prop(l.propertyId)))) return fail('Not your lease.')
          if (!['ACH transfer', 'Check', 'Zelle', 'Money order'].includes(method)) return fail('Choose a payment method.')
          if (pay.status === 'Paid') return fail('This month is already marked as paid.')
          set((s) => ({ rentPayments: s.rentPayments.map((x) => (x.id === paymentId ? { ...x, status: 'Paid', paidDate: today(), method } : x)) }))
          emit('rental.rent_paid', [l.tenantId, l.landlordId], 'Rent payment recorded', `${pay.period} rent of ${fmt$(pay.amount)} for ${propTitle(l.propertyId)} was marked paid (${method}) by ${u.name}.`, { ref: paymentId, propertyId: l.propertyId })
          get().audit('Recorded rent payment', `${propTitle(l.propertyId)} · ${pay.period}`, 'rental')
          return ok(`${pay.period} marked paid`)
        },
        syncRentSchedule: () => {
          const s = get()
          const leases = s.leases.map((l) => ({ ...l, status: l.status === 'Terminated' ? l.status : l.startDate > today() ? 'Upcoming' as const : l.endDate < today() ? 'Ended' as const : 'Active' as const }))
          const rent = [...leases.flatMap((l) => buildRentSchedule(l, s.rentPayments)), ...s.rentPayments.filter((p) => !leases.some((l) => l.id === p.leaseId))]
          const changed = JSON.stringify(rent) !== JSON.stringify(s.rentPayments) || JSON.stringify(leases) !== JSON.stringify(s.leases)
          if (!changed) return
          set({ leases, rentPayments: rent })
          // rent that has just become late: tenant and landlord, once
          rent.filter((r) => r.status === 'Late' && s.rentPayments.find((x) => x.id === r.id)?.status !== 'Late').forEach((r) => {
            const l = leases.find((x) => x.id === r.leaseId)
            if (l) emit('rental.rent_late', [l.tenantId, l.landlordId], 'Rent overdue', `${r.period} rent of ${fmt$(r.amount)} for ${propTitle(l.propertyId)} was due ${r.dueDate}.`, { ref: r.id, propertyId: l.propertyId, system: true })
          })
          // leases that reached their end date: the home becomes vacant
          leases.filter((l) => l.status === 'Ended' && s.leases.find((x) => x.id === l.id)?.status !== 'Ended').forEach((l) => {
            vacate(l.propertyId)
            emit('rental.lease_ended', [l.tenantId, l.landlordId, prop(l.propertyId)?.agentId], 'Lease ended', `The lease for ${propTitle(l.propertyId)} ended on ${l.endDate}.`, { ref: l.id, propertyId: l.propertyId, system: true })
          })
        },
        createMaintenance: (m) => {
          const u = requireUser(); if (isRes(u)) return u
          const lease = get().leases.find((l) => l.tenantId === u.id && l.status === 'Active')
          if (!lease) return fail('You need an active lease to submit maintenance requests.')
          if (m.title.trim().length < 4) return fail('Give the request a short title.')
          if (m.description.trim().length < 10) return fail('Describe the issue in at least 10 characters.')
          const dup = get().maintenance.find((x) => x.leaseId === lease.id && x.status !== 'Resolved' && x.title.trim().toLowerCase() === m.title.trim().toLowerCase())
          if (dup) return fail('You already have an open request with this title.')
          const id = uid('mr')
          set((s) => ({ maintenance: [{ ...m, title: m.title.trim(), description: m.description.trim(), id, leaseId: lease.id, propertyId: lease.propertyId, tenantId: u.id, landlordId: lease.landlordId, status: 'Open', createdAt: now(), updates: [{ id: uid('mu'), at: now(), by: u.name, status: 'Open', note: 'Request submitted.' }] }, ...s.maintenance] }))
          emit('maintenance.new', [lease.landlordId, prop(lease.propertyId)?.agentId], `${m.priority === 'Urgent' ? 'URGENT: ' : ''}Maintenance request`, `${u.name}: ${m.title.trim()} at ${propTitle(lease.propertyId)}.`, { ref: id, propertyId: lease.propertyId })
          get().audit('Submitted maintenance request', `${propTitle(lease.propertyId)}: ${m.title}`, 'rental')
          return ok('Maintenance request submitted', id)
        },
        updateMaintenance: (id, status, note) => {
          const u = requireUser(); if (isRes(u)) return u
          const m = get().maintenance.find((x) => x.id === id)
          if (!m) return fail('Request not found.')
          if (!canManageRental(get().users, u, m, prop(m.propertyId))) return fail('Only the landlord or the assigned agent can update this request.')
          if (m.status === 'Resolved') return fail('This request is already resolved.')
          const order: MaintenanceStatus[] = ['Open', 'In Progress', 'Resolved']
          if (order.indexOf(status) <= order.indexOf(m.status)) return fail(`Status must move forward from ${m.status}.`)
          if (!note.trim()) return fail('Add a note for the tenant.')
          set((s) => ({ maintenance: s.maintenance.map((x) => (x.id === id ? { ...x, status, updates: [...x.updates, { id: uid('mu'), at: now(), by: u.name, status, note: note.trim() }] } : x)) }))
          emit('maintenance.update', [m.tenantId], `Maintenance ${status.toLowerCase()}`, `${m.title}: ${note.trim()}`, { ref: `${id}:${status}`, propertyId: m.propertyId })
          get().audit(`Maintenance → ${status}`, m.title, 'rental')
          return ok(`Request marked ${status}`)
        },

        /* ================= OPEN HOUSES ================= */
        createOpenHouse: (o) => {
          const u = requireUser(); if (isRes(u)) return u
          const p = prop(o.propertyId)
          if (!p) return fail('Choose a property.')
          if (!canManageProperty(get().users, u, p)) return fail('You can only host open houses for listings you own or manage.')
          if (p.status !== 'Active') return fail('Open houses can only be scheduled for active listings.')
          const bad = openHouseError(o); if (bad) return fail(bad)
          const clash = openHouseClash(o, u.id); if (clash) return fail(clash)
          const id = uid('oh')
          set((s) => ({ openHouses: [{ ...o, id, hostId: u.id, attendees: [], cancelled: false, createdAt: now() }, ...s.openHouses] }))
          const when = `${o.date}, ${o.start}–${o.end}`
          emit('openhouse.scheduled', savers(p.id).filter((x) => user(x)?.role === 'buyer'), 'Open house at a home you saved', `${p.title}: ${when}. Register to attend.`, { ref: id, propertyId: p.id })
          emit('openhouse.scheduled', [p.sellerId, p.agentId], 'Open house scheduled', `${u.name} scheduled an open house at ${p.title}: ${when}.`, { ref: id, propertyId: p.id })
          get().audit('Scheduled open house', `${p.title} · ${o.date}`, 'property')
          return ok('Open house scheduled', id)
        },
        registerOpenHouse: (id) => {
          const u = requireUser(); if (isRes(u)) return u
          if (u.role !== 'buyer') return fail('Only Buyer/Tenant accounts can register for open houses.')
          const o = get().openHouses.find((x) => x.id === id)
          if (!o || o.cancelled) return fail('This open house is not available.')
          if (openHouseOver(o)) return fail('This open house has already taken place.')
          const p = prop(o.propertyId)
          if (!p || p.status !== 'Active') return fail('This home is no longer available.')
          if (o.attendees.includes(u.id)) return fail('You are already registered.')
          if (o.attendees.length >= o.capacity) return fail('This open house is full.')
          set((s) => ({ openHouses: s.openHouses.map((x) => (x.id === id ? { ...x, attendees: [...x.attendees, u.id] } : x)) }))
          if (isWorkingAgent(user(p.agentId))) ensureLead(u, p.agentId, p, 'Open House', `Registered for the open house at ${p.title} on ${o.date}.`)
          const count = o.attendees.length + 1
          emit('openhouse.registered', [o.hostId, p.agentId], 'Open house registration', `${u.name} registered for ${p.title} on ${o.date} (${count}/${o.capacity}).`, { ref: id, propertyId: p.id })
          return ok('You are registered')
        },
        unregisterOpenHouse: (id) => {
          const u = requireUser(); if (isRes(u)) return u
          const o = get().openHouses.find((x) => x.id === id)
          if (!o || !o.attendees.includes(u.id)) return fail('You are not registered for this open house.')
          if (o.cancelled || openHouseOver(o)) return fail('This open house is already over.')
          set((s) => ({ openHouses: s.openHouses.map((x) => (x.id === id ? { ...x, attendees: x.attendees.filter((a) => a !== u.id) } : x)) }))
          return ok('Registration cancelled')
        },
        rescheduleOpenHouse: (id, patch) => {
          const u = requireUser(); if (isRes(u)) return u
          const o = get().openHouses.find((x) => x.id === id)
          const p = prop(o?.propertyId)
          if (!o || !p || o.cancelled) return fail('Open house not found.')
          if (!canManageProperty(get().users, u, p)) return fail('Only the owner, the assigned agent or an administrator can change this open house.')
          if (openHouseOver(o)) return fail('This open house has already taken place.')
          const next = { ...o, date: patch.date, start: patch.start, end: patch.end, capacity: patch.capacity, notes: patch.notes }
          const bad = openHouseError(next) ?? openHouseClash(next, o.hostId, id); if (bad) return fail(bad)
          if (next.capacity < o.attendees.length) return fail(`${o.attendees.length} people are already registered. Capacity can't be lower than that.`)
          set((s) => ({ openHouses: s.openHouses.map((x) => (x.id === id ? next : x)) }))
          const moved = o.date !== next.date || o.start !== next.start || o.end !== next.end
          if (moved) emit('openhouse.changed', [...o.attendees, o.hostId, p.sellerId, p.agentId], 'Open house moved', `The open house at ${p.title} is now on ${next.date}, ${next.start}–${next.end}.`, { ref: id, propertyId: p.id })
          get().audit(moved ? 'Rescheduled open house' : 'Edited open house', `${p.title} · ${next.date}`, 'property')
          return ok(moved ? 'Open house moved; registered visitors were told' : 'Open house updated')
        },
        markAttendance: (id, buyerId, present) => {
          const u = requireUser(); if (isRes(u)) return u
          const o = get().openHouses.find((x) => x.id === id)
          const p = prop(o?.propertyId)
          if (!o || !p || o.cancelled || !canManageProperty(get().users, u, p)) return fail('Open house not found.')
          if (o.date > today()) return fail('Attendance can be marked on the day of the event or later.')
          if (!o.attendees.includes(buyerId)) return fail('This visitor is not registered.')
          set((s) => ({ openHouses: s.openHouses.map((x) => (x.id === id ? { ...x, attended: present ? [...new Set([...(x.attended ?? []), buyerId])] : (x.attended ?? []).filter((b) => b !== buyerId) } : x)) }))
          return ok(present ? 'Marked as attended' : 'Marked as not attended')
        },
        cancelOpenHouse: (id) => {
          const u = requireUser(); if (isRes(u)) return u
          const o = get().openHouses.find((x) => x.id === id)
          if (!o || o.cancelled) return fail('Open house not found.')
          const p = prop(o.propertyId)
          if (!p || !canManageProperty(get().users, u, p)) return fail('Only the owner, the assigned agent or an administrator can cancel this open house.')
          if (openHouseOver(o)) return fail('This open house has already taken place.')
          set((s) => ({ openHouses: s.openHouses.map((x) => (x.id === id ? { ...x, cancelled: true } : x)) }))
          emit('openhouse.cancelled', [...o.attendees, o.hostId, p.sellerId, p.agentId], 'Open house cancelled', `The open house at ${p.title} on ${o.date} was cancelled by ${u.name}.`, { ref: id, propertyId: p.id })
          get().audit('Cancelled open house', propTitle(o.propertyId), 'property')
          return ok('Open house cancelled; attendees notified')
        },

        /* ================= SEARCH ================= */
        saveSearch: (name, params) => {
          const u = requireUser(); if (isRes(u)) return u
          if (u.role !== 'buyer') return fail('Saved searches are available to Buyer/Tenant accounts.')
          if (!name.trim()) return fail('Name your search.')
          const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined))
          if (!Object.keys(clean).length) return fail('Apply at least one filter before saving.')
          const key = JSON.stringify(clean)
          if (get().savedSearches.some((s) => s.userId === u.id && JSON.stringify(s.params) === key)) return fail('You already saved a search with these filters.')
          set((s) => ({ savedSearches: [{ id: uid('ss'), userId: u.id, name: name.trim(), params: clean, createdAt: now(), alerts: true }, ...s.savedSearches] }))
          return ok('Search saved; you\'ll be alerted to new matches')
        },
        deleteSearch: (id) => set((s) => ({ savedSearches: s.savedSearches.filter((x) => !(x.id === id && x.userId === s.currentUserId)) })),
        toggleSearchAlerts: (id) => set((s) => ({ savedSearches: s.savedSearches.map((x) => (x.id === id && x.userId === s.currentUserId ? { ...x, alerts: !x.alerts } : x)) })),
        addSearchHistory: (query, kind, resultCount) => {
          const u = me()
          const q = query.trim()
          if (!u || !q) return
          const last = get().searchHistory.find((h) => h.userId === u.id)
          if (last && last.query === q && last.kind === kind) return
          set((s) => ({ searchHistory: [{ id: uid('sh'), userId: u.id, query: q, kind, resultCount, at: now() }, ...s.searchHistory].slice(0, 200) }))
        },
        clearSearchHistory: () => set((s) => ({ searchHistory: s.searchHistory.filter((h) => h.userId !== s.currentUserId) })),

        /* ================= AI ================= */
        addAgentRun: (r) => {
          const u = me()
          set((s) => ({ agentRuns: [{ ...r, id: uid('run'), at: now(), userId: u?.id ?? 'guest' }, ...s.agentRuns].slice(0, 200) }))
          get().audit(`Ran ${r.agent} agent`, r.input.slice(0, 80), 'ai')
        },
        pushChat: (m) => {
          const key = get().currentUserId ?? 'guest'
          set((s) => ({ chats: { ...s.chats, [key]: [...(s.chats[key] ?? []), m].slice(-100) } }))
        },
        clearChat: () => {
          const key = get().currentUserId ?? 'guest'
          set((s) => ({ chats: { ...s.chats, [key]: [] } }))
        },
        setPreferences: (p) => {
          const key = get().currentUserId ?? 'guest'
          set((s) => ({ preferences: { ...s.preferences, [key]: p } }))
        },

        /* ================= ADMIN ================= */
        decideAgent: (id, approve, note) => {
          const u = requireUser(); if (isRes(u)) return u
          if (u.role !== 'admin') return fail('Administrator permission required.')
          const t = get().users.find((x) => x.id === id && x.role === 'agent')
          if (!t) return fail('Agent not found.')
          if (!approve && !note?.trim()) return fail('Give a reason for rejecting the registration.')
          if (!approve && get().properties.some((p) => p.agentId === id && p.status !== 'Sold')) return fail('This agent still has assigned properties. Reassign them first.')
          set((s) => ({ users: s.users.map((x) => (x.id === id ? { ...x, approval: approve ? 'approved' : 'rejected', approvalNote: approve ? undefined : note!.trim() } : x)) }))
          if (approve) emit('agent.approved', [id], 'License verified: welcome!', 'Your license was verified. The administrator will assign properties to you.', { ref: id })
          get().audit(approve ? 'Verified agent license' : 'Rejected agent registration', `${t.name} (${t.license ?? 'no license'}, ${t.licenseState ?? ''})`, 'admin', approve ? 'info' : 'warning')
          return ok(approve ? `${t.name} verified and activated` : `${t.name} rejected`)
        },
        importStarterListings: (sellerId, agentId) => {
          const u = requireUser(); if (isRes(u)) return u
          if (u.role !== 'admin') return fail('Administrator permission required.')
          const seller = get().users.find((x) => x.id === sellerId && x.role === 'seller' && x.active)
          if (!seller) return fail('Choose an active Seller/Landlord account to own the listings.')
          if (!isWorkingAgent(get().users.find((x) => x.id === agentId))) return fail('Choose a verified listing agent.')
          if (get().properties.some((p) => p.id.startsWith('p_s'))) return fail('Starter listings were already imported.')
          const list = starterListings(sellerId, agentId)
          set((s) => ({ properties: [...list, ...s.properties] }))
          set((s) => ({ assignments: [...list.map((p): AgentAssignment => ({ id: uid('as'), propertyId: p.id, propertyTitle: p.title, sellerId, toAgentId: agentId, byId: u.id, byName: u.name, at: now(), note: 'Starter listings import' })), ...s.assignments] }))
          emit('listing.approved', [sellerId], 'Listings added to your account', `${list.length} starter listings were imported and published under your account.`)
          emit('assignment.new_agent', [agentId], 'Properties assigned to you', `${list.length} starter listings were assigned to you.`)
          get().audit('Imported starter listings', `${list.length} listings → ${seller.name}`, 'admin')
          return ok(`${list.length} listings imported and published`)
        },
        toggleUserActive: (id) => {
          const u = requireUser(); if (isRes(u)) return u
          if (u.role !== 'admin') return fail('Administrator permission required.')
          if (id === u.id) return fail('You cannot deactivate your own account.')
          const t = get().users.find((x) => x.id === id)
          if (!t) return fail('User not found.')
          set((s) => ({ users: s.users.map((x) => (x.id === id ? { ...x, active: !x.active } : x)) }))
          get().audit(t.active ? 'Deactivated user' : 'Activated user', t.name, 'admin', 'warning')
          const held = t.active && t.role === 'agent' ? get().properties.filter((p) => p.agentId === id && p.status !== 'Sold').length : 0
          return ok(`${t.name} ${t.active ? 'deactivated' : 'activated'}${held ? `. ${held} listing(s) need a new agent: see Property Management` : ''}`)
        },
        setUserRole: (id, role) => {
          const u = requireUser(); if (isRes(u)) return u
          if (u.role !== 'admin') return fail('Administrator permission required.')
          if (id === u.id) return fail('You cannot change your own role.')
          const t = get().users.find((x) => x.id === id)
          if (!t) return fail('User not found.')
          if (t.role === role) return fail('User already has this role.')
          const s = get()
          if (t.role === 'agent' && (s.leads.some((l) => l.agentId === id) || s.properties.some((p) => p.agentId === id))) return fail('Reassign this agent\'s leads and listings before changing their role.')
          if (t.role === 'agent' && s.users.some((x) => x.brokerId === id)) return fail('This broker still manages a team. Reassign the team first.')
          if (t.role === 'seller' && s.properties.some((p) => p.sellerId === id)) return fail('This seller owns listings. Transfer or delete them before changing the role.')
          if (t.role === 'buyer' && (s.offers.some((o) => o.buyerId === id && OPEN_OFFER.includes(o.status)) || s.leases.some((l) => l.tenantId === id && (l.status === 'Active' || l.status === 'Upcoming')) || s.deals.some((d) => d.buyerId === id && d.status === 'Under Contract')
            || s.appointments.some((a) => a.buyerId === id && ACTIVE_APPT.includes(a.status)) || s.applications.some((a) => a.applicantId === id && a.status === 'Submitted'))) return fail('This buyer has open viewings, offers, applications, a deal or a lease. Close them first.')
          set((st) => ({ users: st.users.map((x) => (x.id === id ? { ...x, role, isBroker: role === 'agent' ? x.isBroker : undefined, teamAccess: undefined, assignedAgentId: undefined, brokerId: role === 'agent' ? x.brokerId : undefined } : x)) }))
          emit('user.role_changed', [id], 'Your role changed', `An administrator changed your role to ${roleLabel[role]}.`)
          get().audit('Changed user role', `${t.name}: ${roleLabel[t.role]} → ${roleLabel[role]}`, 'admin', 'warning')
          return ok(`${t.name} is now ${roleLabel[role]}`)
        },
        setBroker: (id, isBroker) => {
          const u = requireUser(); if (isRes(u)) return u
          if (u.role !== 'admin') return fail('Administrator permission required.')
          const t = get().users.find((x) => x.id === id)
          if (!t || t.role !== 'agent') return fail('Only Agent accounts can be brokers.')
          if (!isBroker && get().users.some((x) => x.brokerId === id)) return fail('Reassign this broker\'s team members first.')
          set((s) => ({ users: s.users.map((x) => (x.id === id ? { ...x, isBroker, teamAccess: false, brokerId: isBroker ? undefined : x.brokerId } : x)) }))
          get().audit(isBroker ? 'Granted broker permissions' : 'Removed broker permissions', t.name, 'admin', 'warning')
          return ok(`${t.name} ${isBroker ? 'is now a managing broker' : 'is no longer a broker'}`)
        },
        setTeamAccess: (id, on) => {
          const u = requireUser(); if (isRes(u)) return u
          if (u.role !== 'admin') return fail('Administrator permission required.')
          const t = user(id)
          if (!t || t.role !== 'agent' || !t.isBroker) return fail('Only managing brokers can have team access.')
          set((s) => ({ users: s.users.map((x) => (x.id === id ? { ...x, teamAccess: on } : x)) }))
          get().audit(on ? 'Granted team access' : 'Removed team access', t.name, 'admin', 'warning')
          return ok(on ? `${t.name} can now work on their team's properties and leads` : `${t.name} is limited to their own assigned properties`)
        },
        submitSupportRequest: (r) => {
          const name = r.name.trim(), message = r.message.trim()
          if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(r.email)) return fail('Enter your name and a valid email.')
          if (message.length < 15 || message.length > 2000) return fail('Write 15 to 2,000 characters.')
          if (get().supportRequests.some((x) => !x.resolved && x.email.toLowerCase() === r.email.toLowerCase() && x.message === message)) return fail('We already have this message.')
          const id = uid('sr')
          set((s) => ({ supportRequests: [{ id, name, email: r.email.trim(), phone: r.phone, topic: r.topic, message, at: now(), resolved: false }, ...s.supportRequests] }))
          emit('support.request', admins(), 'New contact request', `${name} (${r.topic}): ${message.slice(0, 80)}`, { ref: id })
          return ok('Message sent')
        },
        resolveSupportRequest: (id) => {
          const u = requireUser(); if (isRes(u)) return u
          if (u.role !== 'admin') return fail('Administrator permission required.')
          set((s) => ({ supportRequests: s.supportRequests.map((x) => (x.id === id ? { ...x, resolved: true, resolvedBy: u.name } : x)) }))
          return ok('Marked as resolved')
        },
        assignAgentToBroker: (agentId, brokerId) => {
          const u = requireUser(); if (isRes(u)) return u
          if (u.role !== 'admin') return fail('Administrator permission required.')
          const a = get().users.find((x) => x.id === agentId && x.role === 'agent')
          if (!a) return fail('Agent not found.')
          if (a.isBroker) return fail('Brokers lead their own team.')
          if (brokerId && !get().users.some((x) => x.id === brokerId && x.isBroker)) return fail('Choose a broker.')
          set((s) => ({ users: s.users.map((x) => (x.id === agentId ? { ...x, brokerId: brokerId ?? undefined } : x)) }))
          get().audit('Assigned agent to broker team', `${a.name} → ${brokerId ? userName(brokerId) : 'independent'}`, 'admin')
          return ok('Team updated')
        },
        updateConfig: (patch) => {
          const u = requireUser(); if (isRes(u)) return u
          if (u.role !== 'admin') return fail('Administrator permission required.')
          set((s) => ({ config: { ...s.config, ...patch } }))
          get().audit('Updated system configuration', Object.entries(patch).map(([k, v]) => `${k}=${v}`).join(', '), 'admin')
          return ok('Settings saved')
        },
        audit: (action, target, category, severity = 'info') => {
          const u = me()
          set((s) => ({ auditLogs: [{ id: uid('log'), at: now(), actorId: u?.id ?? 'system', actorName: u?.name ?? 'System', action, target, category, severity }, ...s.auditLogs].slice(0, 600) }))
        },
        resetDemo: () => {
          const u = requireUser(); if (isRes(u)) return u
          if (u.role !== 'admin') return fail('Administrator permission required.')
          const { currentUserId, sessionExpiresAt, theme } = get()
          const fresh = initialData()
          const stillExists = fresh.users.some((u) => u.id === currentUserId)
          set({ ...fresh, currentUserId: stillExists ? currentUserId : null, sessionExpiresAt: stillExists ? sessionExpiresAt : null, theme, seededDocs: true })
          return ok('All data erased')
        },
      }
    },
    {
      name: STORAGE_KEY,
      version: 3,
      storage: createJSONStorage(() => safeLocalStorage),
      // functions are not persisted; everything else is
      partialize: (s) => Object.fromEntries(Object.entries(s).filter(([, v]) => typeof v !== 'function')) as unknown as State,
    },
  ),
)

/* ---------------- selectors ---------------- */
export const useCurrentUser = () => useStore((s) => s.users.find((u) => u.id === s.currentUserId) ?? null)
export const useUserById = (id?: string) => useStore((s) => s.users.find((u) => u.id === id))
/** Listings shown in the public marketplace: approved and still on the market. */
export const usePublicProperties = () => {
  const props = useStore((s) => s.properties)
  return props.filter((p) => p.status === 'Active' || p.status === 'Pending')
}
export { teamAgentIds }
