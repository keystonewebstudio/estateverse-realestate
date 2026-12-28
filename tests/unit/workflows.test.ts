import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defaultTerms, STORAGE_KEY, testFixtureData, useStore } from '@/store/useStore'
import { assistantReply, type AssistantContext } from '@/lib/ai/assistant'
import { ADMIN_PASSWORD } from '@/data/initial'
import { sha256Text } from '@/lib/crypto'
import { addDays, isoDate } from '@/lib/utils'

const S = () => useStore.getState()
const as = (email: string) => { S().logout(); const r = S().quickLogin(email); if (!r.ok) throw new Error(r.error); return S().users.find((u) => u.email === email)! }
/** Completes a one-time-code step the way the UI does (the code comes from the simulated inbox). */
const code = (email: string, purpose: 'verify' | 'reset') => { const r = S().requestCode(email, purpose); return r.ok ? r.message! : '' }
const verify = (u: { id: string; email: string }) => S().verifyUser(u.id, code(u.email, 'verify'))
const BUYER = 'buyer@estateverse.com', SELLER = 'seller@estateverse.com', AGENT = 'agent@estateverse.com', ADMIN = 'admin@estateverse.com'
const JAMES = 'james.r@estateverse.com' // ordinary (non-broker) agent on Sarah's team
const future = (d: number) => { let x = addDays(d); while (x.getDay() === 0) x = addDays(1, x); return isoDate(x) }
const listing = (over: Record<string, unknown> = {}) => ({
  title: 'QA Test Home', description: 'A bright, renovated home with an open-plan kitchen and big backyard.', category: 'House' as const, listingType: 'sale' as const,
  price: 640_000, address: '1200 Test Lane', city: 'Austin', state: 'TX', zip: '78704', lat: 30.25, lng: -97.75, beds: 3, baths: 2, sqft: 1850, lotSqft: 5000,
  yearBuilt: 2015, garage: 1, amenities: ['Garage'], propertyTax: 12000, images: [], availableFrom: isoDate(new Date()), sellerId: 'u_seller', agentId: 'u_agent', ...over,
})

beforeEach(async () => {
  localStorage.clear()
  // Tests run against a rich fixture; the shipped app itself starts empty (admin only).
  useStore.setState({ ...testFixtureData(), currentUserId: null, sessionExpiresAt: null, seededDocs: false })
  await S().ensureSeedDocs()
})

/* ------------------------------ A. Registration & login ------------------------------ */
describe('Workflow A: registration, login, sessions', () => {
  it('validates, prevents duplicates, hashes, verifies, then logs in to the right role', async () => {
    const base = { name: 'Nora Lane', email: 'nora@example.com', role: 'seller' as const, phone: '(512) 555-0100', city: 'Austin', state: 'TX' }
    expect((await S().register({ ...base, password: 'weak' })).ok).toBe(false)
    expect((await S().register({ ...base, email: 'not-an-email', password: 'Strong123' })).ok).toBe(false)
    expect((await S().register({ ...base, email: BUYER, password: 'Strong123' })).ok).toBe(false) // duplicate
    expect((await S().register({ ...base, role: 'admin' as never, password: 'Strong123' })).ok).toBe(false) // no self-registered admins
    const r = await S().register({ ...base, password: 'Strong123' })
    expect(r.ok).toBe(true)
    const rec = S().users.find((u) => u.email === 'nora@example.com')!
    expect(rec.role).toBe('seller')
    expect(JSON.stringify(rec)).not.toContain('Strong123')
    expect((await S().login('nora@example.com', 'Strong123')).ok).toBe(false) // unverified
    expect(S().verifyUser(rec.id, '000000').ok).toBe(false) // no code requested yet
    expect(verify(rec).ok).toBe(true)
    expect((await S().login('nora@example.com', 'Wrong123')).ok).toBe(false)
    expect((await S().login('', '')).ok).toBe(false)
    expect((await S().login('NORA@example.com', 'Strong123')).ok).toBe(true) // case-insensitive email
    expect(S().currentUserId).toBe(rec.id)
    S().logout()
    expect(S().currentUserId).toBeNull()
  })

  it('persists only password hashes (no plaintext in localStorage)', async () => {
    await S().login(BUYER, 'Demo@1234')
    const raw = localStorage.getItem(STORAGE_KEY)!
    expect(raw).toBeTruthy()
    expect(raw).not.toContain('Demo@1234')
    expect(raw).not.toMatch(/"password":/)
    expect(JSON.parse(raw).state.currentUserId).toBe('u_buyer') // session survives refresh
  })

  it('blocks inactive accounts and signs out a session when an admin deactivates it', async () => {
    as(ADMIN)
    expect(S().toggleUserActive('u_buyer').ok).toBe(true)
    expect((await S().login(BUYER, 'Demo@1234')).ok).toBe(false)
    expect(S().quickLogin(BUYER).ok).toBe(false)
    // simulate the buyer already signed in in another tab
    useStore.setState({ currentUserId: 'u_buyer', sessionExpiresAt: new Date(Date.now() + 3600_000).toISOString() })
    expect(S().validateSession().ok).toBe(false)
    expect(S().currentUserId).toBeNull()
  })

  it('expires sessions and handles deleted accounts', () => {
    as(BUYER)
    expect(S().validateSession().ok).toBe(true)
    useStore.setState({ sessionExpiresAt: new Date(Date.now() - 1000).toISOString() })
    expect(S().validateSession().ok).toBe(false)
    expect(S().currentUserId).toBeNull()
    useStore.setState({ currentUserId: 'u_ghost', sessionExpiresAt: new Date(Date.now() + 1000_000).toISOString() })
    expect(S().validateSession().ok).toBe(false)
    expect(S().currentUserId).toBeNull()
  })

  it('password reset and change re-hash and require the current password', async () => {
    expect((await S().resetPassword(BUYER, 'short', code(BUYER, 'reset'))).ok).toBe(false)
    expect((await S().resetPassword(BUYER, 'NewPass123', 'nope')).ok).toBe(false) // wrong code
    expect((await S().resetPassword(BUYER, 'NewPass123', code(BUYER, 'reset'))).ok).toBe(true)
    expect(S().requestCode(ADMIN, 'reset').ok).toBe(false) // on-screen codes must not open the admin account
    expect((await S().login(BUYER, 'Demo@1234')).ok).toBe(false)
    expect((await S().login(BUYER, 'NewPass123')).ok).toBe(true)
    expect((await S().changePassword('wrong', 'Another123')).ok).toBe(false)
    expect((await S().changePassword('NewPass123', 'Another123')).ok).toBe(true)
  })

  it('profile updates cannot escalate role or change credentials', () => {
    as(BUYER)
    expect(S().updateProfile({ name: 'Emily C.', role: 'admin', passwordHash: 'x' } as never).ok).toBe(true)
    const me = S().users.find((u) => u.id === 'u_buyer')!
    expect(me.name).toBe('Emily C.')
    expect(me.role).toBe('buyer')
    expect(me.passwordHash).not.toBe('x')
    expect(S().updateProfile({ phone: '555' }).ok).toBe(false)
  })
})

/* ------------------------------ B + K. Listings & price changes ------------------------------ */
describe('Workflow B: listing → approval → marketplace', () => {
  it('draft and pending listings are not public until an admin approves', () => {
    as(SELLER)
    const d = S().addProperty(listing({ title: 'Draft Home' }), 'draft')
    expect(d.ok).toBe(true)
    const draftId = d.ok ? d.id! : ''
    expect(S().properties.find((p) => p.id === draftId)!.status).toBe('Draft')
    // seller cannot bypass approval
    expect(S().setPropertyStatus(draftId, 'Active').ok).toBe(false)
    expect(S().setPropertyStatus(draftId, 'Under Review').ok).toBe(true)
    // admin is notified
    expect(S().notifications.some((n) => n.userId === 'u_admin' && n.title === 'Listing awaiting approval')).toBe(true)
    // admin rejects (reason required), seller resubmits, admin approves
    as(ADMIN)
    expect(S().setPropertyStatus(draftId, 'Rejected').ok).toBe(false)
    expect(S().setPropertyStatus(draftId, 'Rejected', 'Photos missing').ok).toBe(true)
    as(SELLER)
    expect(S().setPropertyStatus(draftId, 'Under Review').ok).toBe(true)
    as(ADMIN)
    expect(S().setPropertyStatus(draftId, 'Active').ok).toBe(false) // nobody assigned yet: the seller's choice is only a request
    expect(S().approveListing(draftId, 'u_agent').ok).toBe(true)
    expect(S().notifications.some((n) => n.userId === 'u_seller' && n.title === 'Listing approved')).toBe(true)
  })

  it('only owners/agents edit; buyers and other sellers are refused at the action level', () => {
    as(BUYER)
    expect(S().updateProperty('p_001', { price: 1 }).ok).toBe(false)
    expect(S().deleteProperty('p_001').ok).toBe(false)
    expect(S().addProperty(listing(), 'submit').ok).toBe(false)
    as('jennifer.w@example.com')
    expect(S().updateProperty('p_001', { price: 1 }).ok).toBe(false)
    as(SELLER)
    expect(S().updateProperty('p_001', { status: 'Sold' } as never).ok).toBe(true)
    expect(S().properties.find((p) => p.id === 'p_001')!.status).toBe('Active') // status can't be patched directly
  })

  it('Workflow K: price change updates the record, history and alerts savers', () => {
    as(SELLER)
    expect(S().updateProperty('p_001', { price: 699_000 }).ok).toBe(true)
    const p = S().properties.find((x) => x.id === 'p_001')!
    expect(p.price).toBe(699_000)
    expect(p.priceHistory!.at(-1)!.price).toBe(699_000)
    expect(S().notifications.some((n) => n.userId === 'u_buyer' && n.kind === 'price' && n.title === 'Price reduced')).toBe(true)
  })
})

/* ------------------------------ C. Search ------------------------------ */
describe('Workflow C: search, favourites, saved searches', () => {
  it('saved searches alert buyers when a matching listing is approved', () => {
    as(BUYER)
    expect(S().saveSearch('Austin under 700k', { city: 'Austin', listingType: 'sale', max: '700000' }).ok).toBe(true)
    expect(S().saveSearch('dup', { city: 'Austin', listingType: 'sale', max: '700000' }).ok).toBe(false)
    expect(S().saveSearch('empty', {}).ok).toBe(false)
    expect(S().toggleSaved('p_002')).toBe(true)
    expect(S().saved.u_buyer).toContain('p_002')
    as(SELLER)
    const r = S().addProperty(listing(), 'submit')
    as(ADMIN)
    expect(S().approveListing(r.ok ? r.id! : '', 'u_agent').ok).toBe(true)
    expect(S().notifications.some((n) => n.userId === 'u_buyer' && n.title === 'Saved search match')).toBe(true)
  })
})

/* ------------------------------ D. Appointments ------------------------------ */
describe('Workflow D: appointments', () => {
  it('validates, prevents collisions and duplicates, and only agents confirm', () => {
    const date = future(4)
    as(BUYER)
    expect(S().requestAppointment({ propertyId: 'p_007', buyerId: 'u_buyer', agentId: 'u_agent3', date: isoDate(new Date()), time: '10:00' }).ok).toBe(false) // today
    expect(S().requestAppointment({ propertyId: 'p_007', buyerId: 'u_buyer', agentId: 'u_agent3', date, time: '10:30' }).ok).toBe(false) // invalid slot
    expect(S().requestAppointment({ propertyId: 'p_007', buyerId: 'u_buyer2', agentId: 'u_agent3', date, time: '10:00' }).ok).toBe(false) // for someone else
    expect(S().requestAppointment({ propertyId: 'p_024', buyerId: 'u_buyer', agentId: 'u_agent4', date, time: '10:00' }).ok).toBe(false) // draft listing
    // US practice (NAR settlement, Aug 17 2024): a written buyer agreement is required before touring
    const noAgreement = S().requestAppointment({ propertyId: 'p_007', buyerId: 'u_buyer', agentId: 'u_agent3', date, time: '10:00' })
    expect(noAgreement.ok).toBe(false)
    expect(noAgreement.ok ? '' : noAgreement.error).toMatch(/buyer agreement/i)
    const me = S().users.find((u) => u.id === 'u_buyer')!
    expect(S().signBuyerAgreement('u_agent3', 'Someone Else').ok).toBe(false) // signature must match the account name
    expect(S().signBuyerAgreement('u_agent3', me.name).ok).toBe(true)
    expect(S().signBuyerAgreement('u_agent3', me.name).ok).toBe(false) // already active
    const r = S().requestAppointment({ propertyId: 'p_007', buyerId: 'u_buyer', agentId: 'u_agent3', date, time: '10:00' })
    expect(r.ok).toBe(true)
    const id = r.ok ? r.id! : ''
    expect(S().requestAppointment({ propertyId: 'p_007', buyerId: 'u_buyer', agentId: 'u_agent3', date, time: '11:00' }).ok).toBe(false) // duplicate
    expect(S().setAppointmentStatus(id, 'Confirmed').ok).toBe(false) // buyer can't confirm
    as('sophia.n@example.com')
    expect(S().requestAppointment({ propertyId: 'p_008', buyerId: 'u_buyer3', agentId: 'u_agent3', date, time: '10:00' }).ok).toBe(false) // same agent+slot
    as('olivia.b@estateverse.com')
    expect(S().setAppointmentStatus(id, 'Confirmed').ok).toBe(true)
    expect(S().setAppointmentStatus(id, 'Completed').ok).toBe(false) // future date
    expect(S().notifications.some((n) => n.userId === 'u_buyer' && n.title === 'Viewing confirmed')).toBe(true)
    expect(S().rescheduleAppointment(id, future(6), '14:00').ok).toBe(true)
    expect(S().appointments.find((a) => a.id === id)!.status).toBe('Rescheduled')
    expect(S().setAppointmentStatus(id, 'Declined').ok).toBe(true)
    expect(S().setAppointmentStatus(id, 'Confirmed').ok).toBe(false) // terminal
  })
})

/* ------------------------------ E. Offers ------------------------------ */
describe('Workflow E: offers & negotiation', () => {
  it('enforces the offer state machine and closes competing offers on acceptance', () => {
    const me = as(BUYER)
    const home = S().properties.find((p) => p.id === 'p_011')!
    const terms = { ...defaultTerms(520_000), leadPaintAcknowledged: true }
    expect(S().submitOffer('p_025', 2500, '', defaultTerms(2500)).ok).toBe(false) // rental
    expect(S().submitOffer('p_029', 900_000, '', defaultTerms(900_000)).ok).toBe(false) // pending listing
    expect(S().submitOffer('p_011', 520_000, '', terms).ok).toBe(false) // no buyer agreement yet
    expect(S().signBuyerAgreement(home.agentId, me.name).ok).toBe(true)
    expect(S().submitOffer('p_011', 10, '', terms).ok).toBe(false) // too small
    expect(S().submitOffer('p_011', 520_000, '', { ...terms, earnestMoney: 100 }).ok).toBe(false) // earnest money below 0.5%
    expect(S().submitOffer('p_011', 520_000, '', { ...terms, financing: 'Cash', financingContingency: true }).ok).toBe(false) // cash can't have a financing contingency
    expect(S().submitOffer('p_011', 520_000, '', { ...terms, closingDate: isoDate(new Date()) }).ok).toBe(false) // closing too soon
    const mine = S().submitOffer('p_011', 520_000, 'Flexible close', terms)
    expect(mine.ok).toBe(true)
    expect(S().offers.find((o) => o.id === (mine.ok ? mine.id : ''))!.terms?.financing).toBe('Conventional')
    expect(S().submitOffer('p_011', 525_000, '', terms).ok).toBe(false) // one open offer per buyer
    const myId = mine.ok ? mine.id! : ''
    expect(S().acceptOffer(myId).ok).toBe(false) // buyer can't accept own offer
    as('jennifer.w@example.com')
    expect(S().counterOffer(myId, 540_000, '').ok).toBe(false) // unrelated seller
    as(SELLER)
    expect(S().counterOffer(myId, 520_000, '').ok).toBe(false) // same amount
    expect(S().counterOffer(myId, 535_000, 'Meet in the middle').ok).toBe(true)
    expect(S().acceptOffer(myId).ok).toBe(false) // waiting on buyer
    as(BUYER)
    expect(S().buyerRespondCounter(myId, true).ok).toBe(true)
    const o = S().offers.find((x) => x.id === myId)!
    expect(o.status).toBe('Accepted')
    expect(o.amount).toBe(535_000)
    expect(o.history.map((h) => h.action)).toEqual(['Submitted', 'Countered', 'Buyer accepted counter'])
    expect(S().properties.find((p) => p.id === 'p_011')!.status).toBe('Pending')
    expect(S().offers.find((x) => x.id === 'o_02')!.status).toBe('Rejected') // competing offer closed
    expect(S().withdrawOffer(myId).ok).toBe(false) // terminal

    // accepted offer → deal under contract with escrow steps
    const deal = S().deals.find((d) => d.offerId === myId)!
    expect(deal.status).toBe('Under Contract')
    expect(deal.price).toBe(535_000)
    expect(deal.steps.map((x) => x.key)).toEqual(['earnest', 'inspection', 'appraisal', 'loan', 'title', 'walkthrough', 'closing'])
    expect(S().completeDealStep(deal.id, 'earnest').ok).toBe(false) // buyer can't tick escrow steps
    as(S().users.find((u) => u.id === home.agentId)!.email)
    expect(S().completeDealStep(deal.id, 'appraisal').ok).toBe(false) // must go in order
    expect(S().setPropertyStatus('p_011', 'Active').ok).toBe(false) // can't relist while under contract
    for (const st of deal.steps) expect(S().completeDealStep(deal.id, st.key).ok).toBe(true)
    const closed = S().deals.find((d) => d.id === deal.id)!
    expect(closed.status).toBe('Closed')
    expect(S().properties.find((p) => p.id === 'p_011')!.status).toBe('Sold')
    expect(S().notifications.some((n) => n.userId === 'u_buyer' && n.kind === 'deal')).toBe(true)
  })

  it('a failed contingency cancels the deal, refunds earnest money and relists the home', () => {
    const me = as(BUYER)
    const home = S().properties.find((p) => p.id === 'p_011')!
    S().signBuyerAgreement(home.agentId, me.name)
    const r = S().submitOffer('p_011', home.price, '', { ...defaultTerms(home.price), leadPaintAcknowledged: true })
    expect(r.ok).toBe(true)
    as(SELLER)
    expect(S().acceptOffer(r.ok ? r.id! : '').ok).toBe(true)
    const deal = S().deals.find((d) => d.propertyId === 'p_011' && d.status === 'Under Contract')!
    as(BUYER)
    expect(S().failDealStep(deal.id, 'title', 'x').ok).toBe(false) // title isn't a buyer contingency
    expect(S().failDealStep(deal.id, 'inspection', 'Foundation crack found').ok).toBe(true)
    const d = S().deals.find((x) => x.id === deal.id)!
    expect(d.status).toBe('Cancelled')
    expect(d.earnestRefunded).toBe(true)
    expect(S().offers.find((o) => o.id === deal.offerId)!.status).toBe('Terminated')
    expect(S().properties.find((p) => p.id === 'p_011')!.status).toBe('Active')
  })
})

/* ------------------------------ F. Leads / CRM ------------------------------ */
describe('Workflow F: inquiry → lead → CRM', () => {
  it('creates a lead and first-contact task, and enforces stage order and ownership', () => {
    as('sophia.n@example.com')
    expect(S().addInquiry({ propertyId: 'p_016', fromName: 'Sophia Nguyen', fromEmail: 'sophia.n@example.com', fromUserId: 'u_buyer3', message: 'Is the pool heated year-round?' }).ok).toBe(true)
    const lead = S().leads.find((l) => l.email === 'sophia.n@example.com' && l.agentId === 'u_agent4')!
    expect(lead.stage).toBe('New Lead')
    expect(S().followUps.some((f) => f.leadId === lead.id && f.title.startsWith('First contact'))).toBe(true)
    expect(S().threads.some((t) => t.participantIds.includes('u_buyer3') && t.participantIds.includes('u_agent4'))).toBe(true)
    // ordinary agent outside the lead cannot touch it
    as(JAMES)
    expect(S().moveLead(lead.id, 'Contacted').ok).toBe(false)
    // listing agent: can't skip stages
    as('marcus.l@estateverse.com')
    expect(S().moveLead(lead.id, 'Closed').ok).toBe(false)
    expect(S().moveLead(lead.id, 'Contacted').ok).toBe(true)
    expect(S().followUps.some((f) => f.leadId === lead.id && f.title.startsWith('Send matching listings'))).toBe(true)
    // broker manages the whole team and can reassign
    as(AGENT)
    expect(S().moveLead(lead.id, 'Qualified').ok).toBe(true)
    expect(S().reassignLead(lead.id, 'u_agent2').ok).toBe(true)
    as(JAMES)
    expect(S().reassignLead(lead.id, 'u_agent3').ok).toBe(false) // not a broker
    expect(S().addLeadNote(lead.id, 'Called, interested').ok).toBe(true) // now James's lead
  })
})

/* ------------------------------ G. Documents ------------------------------ */
describe('Workflow G: documents', () => {
  it('uploads with hash → pending admin review → reviewed; integrity check detects changes', async () => {
    as(BUYER)
    const text = 'Pre-approval letter\nBuyer: Emily Carter\nAmount: $750,000'
    const hash = await sha256Text(text)
    expect(S().addDocument({ name: 'x.txt', category: 'Ownership Documents', ownerId: 'u_buyer', visibleTo: ['buyer'], size: 10, mime: 'text/plain', hash: 'bad', textContent: text }).ok).toBe(false)
    expect(S().addDocument({ name: 'x.txt', category: 'Ownership Documents', propertyId: 'p_016', ownerId: 'u_buyer', visibleTo: ['buyer'], size: 10, mime: 'text/plain', hash, textContent: text }).ok).toBe(false) // unrelated property
    const r = S().addDocument({ name: 'preapproval.txt', category: 'Ownership Documents', ownerId: 'u_buyer', visibleTo: ['buyer'], size: 50, mime: 'text/plain', hash, textContent: text })
    expect(r.ok).toBe(true)
    expect(S().addDocument({ name: 'copy.txt', category: 'Ownership Documents', ownerId: 'u_buyer', visibleTo: ['buyer'], size: 50, mime: 'text/plain', hash, textContent: text }).ok).toBe(false) // duplicate file
    const id = r.ok ? r.id! : ''
    expect(S().documents.find((d) => d.id === id)!.reviewStatus).toBe('Pending Review')
    expect(S().reviewDocument(id, 'Approved').ok).toBe(false) // buyer can't review
    as(ADMIN)
    expect(S().reviewDocument(id, 'Rejected').ok).toBe(false) // note required
    expect(S().reviewDocument(id, 'Approved', 'Looks good').ok).toBe(true)
    expect(S().notifications.some((n) => n.userId === 'u_buyer' && n.title === 'Document approved')).toBe(true)
    expect(S().recordVerification(id, hash)).toBe('Verified')
    expect(S().recordVerification(id, await sha256Text(text + ' '))).toBe('Changed')
  })
})

/* ------------------------------ H. Rentals ------------------------------ */
describe('Workflow H: rental management', () => {
  it('application → approval → lease + rent ledger; maintenance flows forward', () => {
    as('daniel.b@example.com')
    expect(S().submitApplication({ propertyId: 'p_001', monthlyIncome: 9000, moveInDate: future(20), occupants: 2, hasPets: false, employer: 'X', message: '' }).ok).toBe(false) // not a rental
    const app = S().submitApplication({ propertyId: 'p_022', monthlyIncome: 9000, moveInDate: future(20), occupants: 2, hasPets: false, employer: 'ACME', message: 'Hi' })
    expect(app.ok).toBe(true)
    expect(S().decideApplication(app.ok ? app.id! : '', true).ok).toBe(false) // applicant can't approve
    as(SELLER)
    const d = S().decideApplication(app.ok ? app.id! : '', true)
    expect(d.ok).toBe(true)
    const lease = S().leases.find((l) => l.id === (d.ok ? d.id : ''))!
    expect(lease.tenantId).toBe('u_buyer2')
    expect(S().properties.find((p) => p.id === 'p_022')!.status).toBe('Rented')
    expect(S().applications.find((a) => a.id === 'ra_01')!.status).toBe('Declined') // other applicant closed

    // existing lease (Emily): rent ledger + maintenance
    as(BUYER)
    const due = S().rentPayments.find((p) => p.leaseId === 'ls_01' && p.status !== 'Paid')!
    expect(S().recordRentPayment(due.id, 'ACH transfer').ok).toBe(true)
    expect(S().recordRentPayment(due.id, 'ACH transfer').ok).toBe(false)
    expect(S().createMaintenance({ title: 'Leak', description: 'short', category: 'Plumbing', priority: 'Low' }).ok).toBe(false)
    const m = S().createMaintenance({ title: 'Bathroom faucet leaking', description: 'Drips constantly from the hot tap.', category: 'Plumbing', priority: 'Medium' })
    expect(m.ok).toBe(true)
    expect(S().updateMaintenance(m.ok ? m.id! : '', 'In Progress', 'x').ok).toBe(false) // tenant can't update
    as(SELLER)
    expect(S().updateMaintenance(m.ok ? m.id! : '', 'In Progress', '').ok).toBe(false) // note required
    expect(S().updateMaintenance(m.ok ? m.id! : '', 'In Progress', 'Plumber booked').ok).toBe(true)
    expect(S().updateMaintenance(m.ok ? m.id! : '', 'Open', 'reopen').ok).toBe(false) // can't go backwards
    expect(S().notifications.some((n) => n.userId === 'u_buyer' && n.kind === 'maintenance')).toBe(true)
    expect(S().deleteProperty('p_025').ok).toBe(false) // active lease protects the listing
  })
})

/* ------------------------------ I. Open houses ------------------------------ */
describe('Workflow I: open houses', () => {
  it('validates events, registers buyers, enforces capacity', () => {
    as(SELLER)
    const base = { propertyId: 'p_010', date: future(5), start: '13:00', end: '15:00', capacity: 1, notes: '' }
    expect(S().createOpenHouse({ ...base, end: '12:00' }).ok).toBe(false)
    expect(S().createOpenHouse({ ...base, date: isoDate(new Date()) }).ok).toBe(false)
    expect(S().createOpenHouse({ ...base, propertyId: 'p_007' }).ok).toBe(false) // not seller's listing
    const r = S().createOpenHouse(base)
    expect(r.ok).toBe(true)
    expect(S().createOpenHouse({ ...base, start: '14:00', end: '16:00' }).ok).toBe(false) // overlap
    const id = r.ok ? r.id! : ''
    as(BUYER)
    expect(S().registerOpenHouse(id).ok).toBe(true)
    expect(S().registerOpenHouse(id).ok).toBe(false) // already registered
    as('daniel.b@example.com')
    expect(S().registerOpenHouse(id).ok).toBe(false) // full
    expect(S().openHouses.find((o) => o.id === id)!.attendees).toEqual(['u_buyer'])
  })
})

/* ------------------------------ Admin & agents ------------------------------ */
describe('Admin controls & AI-agent idempotency', () => {
  it('admin-only actions are refused for other roles and audited for admins', () => {
    as(AGENT)
    expect(S().toggleUserActive('u_buyer').ok).toBe(false)
    expect(S().updateConfig({ allowRegistrations: false }).ok).toBe(false)
    expect(S().broadcast('all', 'Hi', 'Hello all').ok).toBe(false)
    as(ADMIN)
    expect(S().toggleUserActive('u_admin').ok).toBe(false) // not self
    expect(S().setUserRole('u_agent2', 'buyer').ok).toBe(false) // agent owns leads/listings
    expect(S().setUserRole('u_buyer4', 'seller').ok).toBe(true)
    expect(S().broadcast('agent', 'Team meeting', 'Monday 9:00 AM ET').ok).toBe(true)
    expect(S().notifications.filter((n) => n.title.includes('Team meeting')).length).toBe(S().users.filter((u) => u.role === 'agent' && u.active).length)
    expect(S().auditLogs.slice(0, 5).some((l) => l.action === 'Sent announcement')).toBe(true)
  })

  it('repeated agent-style operations do not create duplicate records', () => {
    as(AGENT)
    const f = { leadId: 'l_02', agentId: 'u_agent', title: 'Priority: Daniel Brooks (Qualified)', channel: 'Call' as const, dueDate: isoDate(new Date()), dueTime: '11:00', createdBy: 'Follow-Up Agent' as const }
    expect(S().addFollowUp(f).ok).toBe(true)
    const r2 = S().addFollowUp(f)
    expect(r2.ok && r2.message).toBe('Existing reminder updated')
    expect(S().followUps.filter((x) => x.title === f.title && !x.done).length).toBe(1)
    const before = S().notifications.length
    S().shareRecommendations('u_buyer', 'Same', 'Same body')
    S().shareRecommendations('u_buyer', 'Same', 'Same body')
    expect(S().notifications.length).toBe(before + 1)
  })

  it('erase everything returns to a fresh installation (administrator only, no demo data)', async () => {
    as(ADMIN)
    S().resetDemo()
    expect(S().users.map((u) => u.email)).toEqual(['admin@estateverse.com'])
    for (const k of ['properties', 'offers', 'appointments', 'leads', 'deals', 'agreements', 'documents', 'leases'] as const) expect(S()[k]).toHaveLength(0)
    S().logout()
    expect((await S().login('admin@estateverse.com', ADMIN_PASSWORD)).ok).toBe(true)
    expect(JSON.stringify(S().users)).not.toContain(ADMIN_PASSWORD)
  })

  it('a full localStorage quota does not crash actions; state still updates in memory', () => {
    as(BUYER)
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('quota', 'QuotaExceededError') })
    try {
      expect(() => S().toggleSaved('p_010')).not.toThrow()
      expect(S().saved['u_buyer']).toContain('p_010')
    } finally {
      spy.mockRestore()
    }
  })
})


/* ------------------------------ Fresh install: the full US sequence from zero ------------------------------ */
describe('Fresh install: agent → seller → admin → buyer, from an empty database', () => {
  beforeEach(() => {
    localStorage.clear()
    as(ADMIN)
    S().resetDemo()
    S().logout()
  })
  const reg = async (name: string, email: string, role: 'buyer' | 'seller' | 'agent', extra: Record<string, string> = {}) => {
    const r = await S().register({ name, email, role, password: 'Strong123', phone: '(512) 555-0100', city: 'Austin', state: 'TX', ...extra })
    if (!r.ok) throw new Error(r.error)
    const u = S().users.find((x) => x.email === email)!
    verify(u)
    return u
  }

  it('runs the whole sequence and enforces each US rule on the way', async () => {
    expect(S().properties).toHaveLength(0)
    // 1. agent registers with a license → pending until admin verifies
    expect((await S().register({ name: 'Tom Agent', email: 'tom@x.com', role: 'agent', password: 'Strong123', phone: '1', city: 'Austin', state: 'TX' })).ok).toBe(false) // license required
    const agent = await reg('Tom Agent', 'tom@x.com', 'agent', { license: 'TX-0654321', licenseState: 'TX' })
    expect(S().users.find((u) => u.id === agent.id)!.approval).toBe('pending')
    expect((await S().login('tom@x.com', 'Strong123')).ok).toBe(false) // can't work before verification
    // 2. seller cannot list without a verified agent
    const seller = await reg('Sara Seller', 'sara@x.com', 'seller')
    await S().login('sara@x.com', 'Strong123')
    const draft = { title: 'Old Bungalow', description: 'Charming 1950s bungalow close to downtown with a large yard.', category: 'House' as const, listingType: 'sale' as const, price: 450_000, address: '12 Elm St', city: 'Austin', state: 'TX', zip: '78704', lat: 30.25, lng: -97.75, beds: 3, baths: 2, sqft: 1500, lotSqft: 6000, yearBuilt: 1955, garage: 1, amenities: ['Garage'], propertyTax: 9000, images: [], availableFrom: isoDate(new Date()), sellerId: seller.id, agentId: agent.id }
    expect(S().addProperty(draft, 'submit').ok).toBe(false)
    // 3. admin verifies the agent
    S().logout()
    await S().login('admin@estateverse.com', ADMIN_PASSWORD)
    expect(S().decideAgent(agent.id, true).ok).toBe(true)
    // 4. seller lists; pre-1978 needs a lead-paint disclosure
    S().logout()
    await S().login('sara@x.com', 'Strong123')
    expect(S().addProperty(draft, 'submit').ok).toBe(false)
    const added = S().addProperty({ ...draft, leadPaint: { status: 'none-known', disclosedAt: new Date().toISOString() } }, 'submit')
    expect(added.ok).toBe(true)
    const pid = added.ok ? added.id! : ''
    expect(S().properties.find((p) => p.id === pid)!.status).toBe('Under Review')
    // 5. admin approves the listing
    S().logout()
    await S().login('admin@estateverse.com', ADMIN_PASSWORD)
    expect(S().approveListing(pid, agent.id).ok).toBe(true)
    // 6. buyer: agreement → viewing → offer (with lead-paint acknowledgment)
    const buyer = await reg('Ben Buyer', 'ben@x.com', 'buyer')
    S().logout()
    await S().login('ben@x.com', 'Strong123')
    expect(S().signBuyerAgreement(agent.id, 'Ben Buyer').ok).toBe(true)
    expect(S().leads.some((l) => l.agentId === agent.id && l.email === 'ben@x.com')).toBe(true)
    expect(S().requestAppointment({ propertyId: pid, buyerId: buyer.id, agentId: agent.id, date: future(3), time: '10:00' }).ok).toBe(true)
    expect(S().submitOffer(pid, 440_000, '', defaultTerms(440_000)).ok).toBe(false) // must acknowledge lead paint
    const offer = S().submitOffer(pid, 440_000, 'Pre-approved', { ...defaultTerms(440_000), leadPaintAcknowledged: true })
    expect(offer.ok).toBe(true)
    // 7. seller accepts → under contract; agent completes escrow → Sold
    S().logout()
    await S().login('sara@x.com', 'Strong123')
    expect(S().acceptOffer(offer.ok ? offer.id! : '').ok).toBe(true)
    expect(S().properties.find((p) => p.id === pid)!.status).toBe('Pending')
    S().logout()
    await S().login('tom@x.com', 'Strong123')
    const deal = S().deals[0]
    for (const st of deal.steps) expect(S().completeDealStep(deal.id, st.key).ok).toBe(true)
    expect(S().properties.find((p) => p.id === pid)!.status).toBe('Sold')
    expect(S().users.find((u) => u.id === agent.id)!.dealsClosed).toBe(1)
  })

  it('an admin can reject an agent license with a reason, and import the optional 18 starter listings once', async () => {
    const a = await reg('Rita Agent', 'rita@x.com', 'agent', { license: 'TX-1', licenseState: 'TX' })
    const seller = await reg('Sam Seller', 'sam@x.com', 'seller')
    await S().login('admin@estateverse.com', ADMIN_PASSWORD)
    expect(S().importStarterListings(seller.id, a.id).ok).toBe(false) // agent not verified yet
    expect(S().decideAgent(a.id, false, 'License number not found').ok).toBe(true)
    expect(S().users.find((u) => u.id === a.id)!.approval).toBe('rejected')
    expect(S().decideAgent(a.id, true).ok).toBe(true)
    expect(S().importStarterListings(seller.id, a.id).ok).toBe(true)
    expect(S().properties.length).toBeGreaterThanOrEqual(16)
    expect(S().properties.length).toBeLessThanOrEqual(20)
    expect(S().properties.every((p) => p.status === 'Active' && p.sellerId === seller.id && p.agentId === a.id)).toBe(true)
    expect(S().properties.filter((p) => p.yearBuilt < 1978).every((p) => p.leadPaint)).toBe(true)
    expect(S().importStarterListings(seller.id, a.id).ok).toBe(false) // only once
  })
})

/* ------------------------------ AI assistant understanding ------------------------------ */
describe('AI assistant understands free-form questions', () => {
  const ctx = (userId: string | null, last: string[] = []): AssistantContext => {
    const s = S()
    return { user: s.users.find((u) => u.id === userId) ?? null, users: s.users, properties: s.properties, offers: s.offers, appointments: s.appointments, deals: s.deals, leads: s.leads, followUps: s.followUps, agreements: s.agreements, leases: s.leases, rentPayments: s.rentPayments, maintenance: s.maintenance, documents: s.documents, saved: [], lastPropertyIds: last }
  }
  const ask = (q: string, u: string | null = null, last: string[] = []) => assistantReply(q, ctx(u, last))

  it('routes searches, facts, follow-ups, calculations and knowledge questions', () => {
    const search = ask('I want a 3 bedrom house in miami under 800k with a pool') // note the typo
    expect(search.agent).toBe('Property Search Agent')
    expect(search.propertyIds?.length).toBeGreaterThan(0)
    expect(S().properties.find((p) => p.id === search.propertyIds![0])!.city).toBe('Miami')
    expect(ask('tell me about the first one', null, search.propertyIds).text).toContain(S().properties.find((p) => p.id === search.propertyIds![0])!.title)
    expect(ask("what's the hoa on brickell skyline condo").text).toMatch(/HOA fee of \*\*\$[\d,]+\/month/)
    expect(ask('compare these', null, search.propertyIds).text).toContain('Best value per sq ft')
    expect(ask('what is earnest money').agent).toBe('Knowledge Base')
    expect(ask('what happens after my offer is accepted').text).toMatch(/under contract/i)
    expect(ask('how does this app work step by step').text).toMatch(/Agent.*license/i)
    expect(ask('how to become an agent').text).toMatch(/license/i)
    expect(ask('monthly payment on a 650k home with 10% down at 6.5%').text).toMatch(/\$3,698/)
    expect(ask('how much house can i afford if i earn 120k a year').agent).toBe('Calculator')
    expect(ask('what is a 2000 sq ft house in austin worth').agent).toBe('Property Valuation Agent')
    expect(ask('kiraye pe flat new york').propertyIds!.every((id) => S().properties.find((p) => p.id === id)!.listingType === 'rent')).toBe(true)
    expect(ask('my offers', 'u_buyer').agent).toBe('Broker Agent')
    expect(ask('my leads', 'u_agent').agent).toBe('Broker Agent')
    expect(ask('what is pending for me', 'u_admin').text).toContain('Listings to approve')
    expect(ask('asdfgh').text).toMatch(/rephrase/)
  })

  it('answers sensibly on a fresh install with no data', () => {
    as(ADMIN)
    S().resetDemo()
    expect(ask('house in miami under 800k').text).toMatch(/no active listings yet/i)
    expect(ask('show agents').text).toMatch(/No verified agents yet/)
    expect(ask('what is escrow').agent).toBe('Knowledge Base')
  })
})
