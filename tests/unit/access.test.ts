/**
 * Business rules that must never break: property-level agent access, isolation between users, and who is notified.
 * Scenario numbers refer to the acceptance list in AUDIT.md (round 3).
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { buildRentSchedule, defaultTerms, testFixtureData, useStore } from '@/store/useStore'
import { NOTIFICATION_RULES, type NotificationEvent } from '@/config/notifications'
import { canAccessPath } from '@/config/access'
import { canMessage, canSeeSeller, clientBuyerIds, scopedData } from '@/lib/scope'
import { sha256Text } from '@/lib/crypto'
import { addDays, isoDate } from '@/lib/utils'
import type { Property } from '@/types'

const S = () => useStore.getState()
const ID: Record<string, string> = {
  admin: 'admin@estateverse.com', A: 'james.r@estateverse.com', B: 'olivia.b@estateverse.com', marcus: 'marcus.l@estateverse.com', broker: 'agent@estateverse.com',
  seller: 'seller@estateverse.com', seller2: 'jennifer.w@example.com', buyer: 'buyer@estateverse.com', daniel: 'daniel.b@example.com', sophia: 'sophia.n@example.com',
}
const as = (who: string) => { S().logout(); const r = S().quickLogin(ID[who]); if (!r.ok) throw new Error(r.error); return S().users.find((u) => u.email === ID[who])! }
const me = (id: string) => S().users.find((u) => u.id === id)!
const see = (id: string) => scopedData(S(), me(id))
const P = (id: string) => S().properties.find((p) => p.id === id)!
const future = (d: number) => { let x = addDays(d); while (x.getDay() === 0) x = addDays(1, x); return isoDate(x) }
/** Runs an action and returns exactly who was notified of what: ["u_agent2 viewing.requested", …] */
const sent = (fn: () => { ok: boolean } | void) => {
  const before = new Map(S().notifications.map((n) => [n.id, n.at + n.body]))
  const r = fn()
  if (r && !r.ok) throw new Error((r as unknown as { error: string }).error)
  return S().notifications.filter((n) => before.get(n.id) !== n.at + n.body).map((n) => `${n.userId} ${n.event}`).sort()
}
const newListing = (over: Partial<Property> = {}) => ({
  title: 'QA Test Home', description: 'A bright, renovated home with an open-plan kitchen and big backyard.', category: 'House' as const, listingType: 'sale' as const,
  price: 640_000, address: '1200 Test Lane', city: 'Austin', state: 'TX', zip: '78704', lat: 30.25, lng: -97.75, beds: 3, baths: 2, sqft: 1850, lotSqft: 5000,
  yearBuilt: 2015, garage: 1, amenities: ['Garage'], propertyTax: 12000, images: [], availableFrom: isoDate(new Date()), sellerId: 'u_seller', ...over,
})
const rental = { deposit: 3000, leaseMonths: 6, petsAllowed: false, furnished: true, utilitiesIncluded: false }

beforeEach(() => {
  localStorage.clear()
  const d = testFixtureData()
  // Sarah's broker "team access" is on in the fixture; ordinary checks below use agents A (James) and B (Olivia)
  useStore.setState({ ...d, notifications: [], preferences: {}, currentUserId: null, sessionExpiresAt: null, seededDocs: true })
})

describe('Scenarios 1–6: assignment, access and reassignment', () => {
  it('1–2. seller can only request an agent; admin assigns; the assigned agent gets access', () => {
    as('seller')
    const r = S().addProperty(newListing({ preferredAgentId: 'u_agent2' }), 'submit')
    const id = r.ok ? r.id! : ''
    expect(P(id)).toMatchObject({ status: 'Under Review', agentId: '', preferredAgentId: 'u_agent2' })
    expect(see('u_agent2').properties.some((p) => p.id === id)).toBe(false) // a request gives no access
    expect(S().reassignPropertyAgent(id, 'u_agent2').ok).toBe(false) // sellers can't assign
    as('A')
    expect(S().reassignPropertyAgent(id, 'u_agent2').ok).toBe(false) // agents can't assign themselves
    expect(S().updateProperty(id, { price: 650_000 }).ok).toBe(false)
    as('admin')
    expect(sent(() => S().reassignPropertyAgent(id, 'u_agent2', 'Local expert'))).toEqual(['u_agent2 assignment.new_agent', 'u_seller assignment.seller'])
    expect(S().assignments[0]).toMatchObject({ propertyId: id, fromAgentId: undefined, toAgentId: 'u_agent2', byId: 'u_admin', note: 'Local expert' })
    as('A')
    expect(see('u_agent2').managedProperties.some((p) => p.id === id)).toBe(true)
    expect(S().updateProperty(id, { price: 650_000 }).ok).toBe(true)
  })

  it('3–4. another agent sees nothing of it and cannot act on it by id', async () => {
    const p = P('p_001') // agent A
    const b = see('u_agent3')
    for (const list of [b.appointments, b.offers, b.managedProperties.map((x) => ({ propertyId: x.id })), b.inquiries]) expect(list.some((x) => x.propertyId === p.id)).toBe(false)
    as('B')
    const attempts: [string, () => { ok: boolean }][] = [
      ['edit', () => S().updateProperty('p_001', { price: 1_000_000 })], ['delete', () => S().deleteProperty('p_001')], ['status', () => S().setPropertyStatus('p_001', 'Draft')],
      ['assign to self', () => S().reassignPropertyAgent('p_001', 'u_agent3')], ['approve', () => S().approveListing('p_001', 'u_agent3')],
      ['viewing', () => S().setAppointmentStatus('a_01', 'Cancelled')], ['reschedule', () => S().rescheduleAppointment('a_01', future(5), '15:00')],
      ['offer reject', () => S().rejectOffer('o_02')], ['offer accept', () => S().acceptOffer('o_02')], ['counter', () => S().counterOffer('o_02', 540_000, '')],
      ['open house create', () => S().createOpenHouse({ propertyId: 'p_001', date: future(6), start: '10:00', end: '11:00', capacity: 5, notes: '' })],
      ['open house cancel', () => S().cancelOpenHouse('oh_01')], ['open house move', () => S().rescheduleOpenHouse('oh_01', { date: future(7), start: '10:00', end: '11:00', capacity: 25, notes: '' })],
      ['inquiry reply', () => S().replyInquiry('i_01', 'Hello there')], ['application', () => S().decideApplication('ra_01', true)], ['maintenance', () => S().updateMaintenance('mr_01', 'Resolved', 'done')],
      ['lease', () => S().createLease({ propertyId: 'p_022', tenantId: 'u_buyer2', startDate: future(3), endDate: future(300), monthlyRent: 1, deposit: 0, dueDay: 1 })],
      ['lead note', () => S().addLeadNote('l_13', 'x')], ['lead move', () => S().moveLead('l_13', 'Contacted')], ['lead delete', () => S().deleteLead('l_13')],
      ['reminder on their lead', () => S().addFollowUp({ leadId: 'l_13', agentId: 'u_agent3', title: 'x', channel: 'Call', dueDate: future(1), dueTime: '10:00', createdBy: 'manual' })],
      ['message their seller', () => S().startThread('u_seller3', 'hi', 'hello')], ['read their thread', () => S().sendMessage('t_01', 'hello')],
    ]
    for (const [name, fn] of attempts) expect(fn().ok, name).toBe(false)
    // giving an assigned listing away is not the agent's decision either
    as('A')
    expect(S().updateProperty('p_001', { agentId: 'u_agent5' }).ok).toBe(false)
  })

  it('5–6. reassignment moves all open work, revokes the old agent, and tells only the people affected', () => {
    // open work on p_001 with agent A: a viewing, a countered offer, an open house, a conversation; plus a lead
    as('admin')
    useStore.setState((s) => ({ leads: s.leads.map((l) => (l.id === 'l_01' ? { ...l, agentId: 'u_agent2' } : l)) }))
    expect(see('u_agent2').appointments.some((a) => a.id === 'a_01')).toBe(true)
    const who = sent(() => S().reassignPropertyAgent('p_001', 'u_agent3'))
    expect(who).toEqual(['u_agent2 assignment.previous_agent', 'u_agent3 assignment.new_agent', 'u_buyer assignment.buyer', 'u_seller assignment.seller'])
    const a = see('u_agent2'), b = see('u_agent3')
    for (const [k, id] of [['appointments', 'a_01'], ['offers', 'o_01'], ['managedProperties', 'p_001'], ['leads', 'l_01'], ['inquiries', 'i_02']] as const) {
      expect((a[k] as { id: string }[]).some((x) => x.id === id), `A still sees ${k}`).toBe(false)
      expect((b[k] as { id: string }[]).some((x) => x.id === id), `B sees ${k}`).toBe(true)
    }
    expect(S().threads.find((t) => t.id === 't_01')!.participantIds.sort()).toEqual(['u_agent3', 'u_buyer'])
    expect(S().openHouses.find((o) => o.id === 'oh_01')!.hostId).toBe('u_agent3')
    as('A')
    for (const fn of [() => S().updateProperty('p_001', { price: 700_000 }), () => S().setAppointmentStatus('a_01', 'Cancelled'), () => S().cancelOpenHouse('oh_01'), () => S().sendMessage('t_01', 'hi'), () => S().addLeadNote('l_01', 'x')]) expect(fn().ok).toBe(false)
    as('B')
    expect(S().rescheduleAppointment('a_01', future(6), '11:00').ok).toBe(true)
    expect(S().sendMessage('t_01', 'Hello, I am your new contact').ok).toBe(true)
    expect(S().rescheduleOpenHouse('oh_01', { date: future(8), start: '10:00', end: '12:00', capacity: 25, notes: '' }).ok).toBe(true)
  })

  it('past records also follow the property, but keep the original agent on file', () => {
    as('admin')
    S().reassignPropertyAgent('p_005', 'u_agent3') // rejected offer o_04 was handled by the broker
    expect(S().offers.find((o) => o.id === 'o_04')!.agentId).toBe('u_agent')
    useStore.setState((s) => ({ users: s.users.map((u) => ({ ...u, teamAccess: false })) }))
    expect(see('u_agent').offers.some((o) => o.id === 'o_04')).toBe(false)
    expect(see('u_agent3').offers.some((o) => o.id === 'o_04')).toBe(true)
  })

  it('a clash in the new agent’s calendar sends the viewing back for confirmation', () => {
    useStore.setState((s) => ({ appointments: [...s.appointments, { ...s.appointments[0], id: 'a_x', propertyId: 'p_007', buyerId: 'u_buyer3', agentId: 'u_agent3' }] }))
    as('admin'); S().reassignPropertyAgent('p_001', 'u_agent3')
    expect(S().appointments.find((a) => a.id === 'a_01')!.status).toBe('Requested')
    as('B')
    expect(S().setAppointmentStatus('a_01', 'Confirmed').ok).toBe(false)
  })

  it('merges leads when the new agent already has the same contact, without losing notes', () => {
    const l = S().leads.find((x) => x.id === 'l_01')!
    useStore.setState((s) => ({ appointments: [], offers: [], leads: [{ ...l, agentId: 'u_agent2', notes: [{ id: 'n1', text: 'from A', at: l.createdAt, by: 'A' }] }, { ...l, id: 'l_b', agentId: 'u_agent3', stage: 'New Lead', propertyId: 'p_007', notes: [{ id: 'n2', text: 'from B', at: l.createdAt, by: 'B' }] }, ...s.leads.filter((x) => x.id !== 'l_01')] }))
    as('admin'); S().reassignPropertyAgent('p_001', 'u_agent3')
    const open = S().leads.filter((x) => x.email === l.email && x.stage !== 'Closed')
    expect(open).toHaveLength(1)
    expect(open[0]).toMatchObject({ id: 'l_b', agentId: 'u_agent3', stage: 'Property Viewing' })
    expect(open[0].notes.map((n) => n.text)).toEqual(expect.arrayContaining(['from A', 'from B']))
  })

  it('admin assigns an agent to a seller: existing listings move, new ones follow automatically, one message per person', () => {
    as('admin')
    const n = S().properties.filter((p) => p.sellerId === 'u_seller2' && p.agentId !== 'u_agent2').length
    expect(n).toBeGreaterThan(3)
    const who = sent(() => S().assignAgentToSeller('u_seller2', 'u_agent2', true))
    expect(who).toEqual(['u_agent2 assignment.new_agent', 'u_agent3 assignment.previous_agent', 'u_seller2 assignment.seller'])
    expect(S().properties.filter((p) => p.sellerId === 'u_seller2').every((p) => p.agentId === 'u_agent2')).toBe(true)
    as('seller2')
    const r = S().addProperty(newListing({ sellerId: 'u_seller2' }), 'submit')
    expect(P(r.ok ? r.id! : '')).toMatchObject({ agentId: 'u_agent2', status: 'Under Review' })
    expect(S().assignAgentToSeller('u_seller2', 'u_agent3', true).ok).toBe(false)
  })

  it('a broker is limited to their own assignments unless the admin turns on team access', () => {
    as('admin'); expect(S().setTeamAccess('u_agent', false).ok).toBe(true)
    as('broker')
    expect(S().updateProperty('p_001', { price: 700_000 }).ok).toBe(false)
    expect(S().reassignPropertyAgent('p_001', 'u_agent3').ok).toBe(false)
    expect(see('u_agent').managedProperties.every((p) => p.agentId === 'u_agent')).toBe(true)
    expect(S().setTeamAccess('u_agent', true).ok).toBe(false)
    as('admin'); S().setTeamAccess('u_agent', true)
    as('broker')
    expect(sent(() => S().reassignPropertyAgent('p_002', 'u_agent3'))).toContain('u_admin assignment.admin')
  })

  it('live listings always have a working agent; unverified or inactive agents cannot be assigned', () => {
    as('admin')
    expect(S().reassignPropertyAgent('p_001', null).ok).toBe(false)
    S().toggleUserActive('u_agent3')
    expect(S().reassignPropertyAgent('p_001', 'u_agent3').ok).toBe(false)
    expect(S().approveListing('p_031', 'u_agent3').ok).toBe(false)
  })

  it('with approval switched off, a listing still waits for its agent, then goes live', () => {
    as('admin'); S().updateConfig({ requireListingApproval: false })
    as('seller'); const r = S().addProperty(newListing(), 'submit'); const id = r.ok ? r.id! : ''
    expect(P(id).status).toBe('Under Review')
    as('admin'); S().reassignPropertyAgent(id, 'u_agent4')
    expect(P(id)).toMatchObject({ status: 'Active', agentId: 'u_agent4' })
  })
})

describe('Scenario 7 and other isolation rules', () => {
  it('7. a seller manages own properties only', () => {
    const s = see('u_seller')
    expect(s.managedProperties.every((p) => p.sellerId === 'u_seller')).toBe(true)
    expect(s.offers.every((o) => o.sellerId === 'u_seller')).toBe(true)
    expect(s.leads).toHaveLength(0)
    as('seller2')
    for (const fn of [() => S().updateProperty('p_001', { price: 700_000 }), () => S().deleteProperty('p_001'), () => S().acceptOffer('o_02'), () => S().decideApplication('ra_01', true), () => S().endLease('ls_01'), () => S().setPropertyStatus('p_001', 'Draft'), () => S().replyInquiry('i_01', 'hello')]) expect(fn().ok).toBe(false)
    as('seller')
    expect(S().updateProperty('p_001', { price: 700_000 }).ok).toBe(true)
  })

  it('protected fields cannot be patched through an edit', () => {
    as('seller')
    S().updateProperty('p_001', { sellerId: 'u_seller2', featured: false, views: 0, createdAt: 'x', status: 'Sold', id: 'zz' } as never)
    expect(P('p_001')).toMatchObject({ sellerId: 'u_seller', featured: true, status: 'Active' })
    expect(P('p_001').views).toBeGreaterThan(0)
  })

  it('contacts, client lists and seller identity are limited to real relationships', () => {
    const db = S()
    expect(canMessage(db, me('u_agent2'), me('u_seller3'))).toBe(false) // owns nothing assigned to A
    expect(canMessage(db, me('u_agent2'), me('u_seller'))).toBe(true)
    expect(canMessage(db, me('u_buyer'), me('u_buyer2'))).toBe(false)
    expect(canMessage(db, me('u_seller2'), me('u_seller'))).toBe(false)
    expect(canMessage(db, me('u_buyer2'), me('u_seller3'))).toBe(false)
    expect(canMessage(db, me('u_buyer'), me('u_agent5'))).toBe(true)
    expect([...clientBuyerIds(db, me('u_agent5'))]).toEqual(['u_buyer3']) // only the applicant for the rental assigned to them
    expect(canSeeSeller(db, me('u_agent3'), P('p_001'))).toBe(false)
    expect(canSeeSeller(db, null, P('p_001'))).toBe(false)
    expect(canSeeSeller(db, me('u_agent2'), P('p_001'))).toBe(true)
    // open-house visitors are anonymous to outsiders
    expect(see('u_buyer').openHouses.find((o) => o.id === 'oh_01')!.attendees).toEqual(['hidden_0'])
    expect(see('u_agent2').openHouses.find((o) => o.id === 'oh_01')!.attendees).toEqual(['u_buyer2'])
  })

  it('documents: another buyer’s files and purchase agreements stay private, and follow the property on reassignment', async () => {
    const add = async (who: string, name: string, category: 'Purchase Agreements' | 'Disclosures') => { const u = as(who); const r = S().addDocument({ name, category, propertyId: 'p_001', ownerId: u.id, visibleTo: ['buyer', 'seller', 'agent'], size: 10, mime: 'text/plain', hash: await sha256Text(name), textContent: name }); if (!r.ok) throw new Error(r.error); return r.id! }
    useStore.setState((s) => ({ appointments: [...s.appointments, { ...s.appointments[0], id: 'a_d', buyerId: 'u_buyer2', time: '15:00' }] }))
    const proof = await add('buyer', 'proof.txt', 'Disclosures')
    const contract = await add('seller', 'contract.txt', 'Purchase Agreements')
    const agentDoc = await add('A', 'brochure.txt', 'Disclosures')
    const ids = (u: string) => see(u).documents.map((d) => d.id)
    expect(ids('u_buyer2')).toEqual([agentDoc]) // neither the other buyer's proof nor the contract
    expect(ids('u_buyer')).not.toContain(contract) // offer not accepted yet
    expect(ids('u_agent2')).toEqual(expect.arrayContaining([proof, contract, agentDoc]))
    expect(ids('u_agent3')).toEqual([])
    as('admin'); S().reassignPropertyAgent('p_001', 'u_agent3')
    expect(ids('u_agent2')).toEqual([])
    expect(ids('u_agent3')).toHaveLength(3)
    as('A')
    expect(S().recordVerification(proof, 'x')).toBe('Not Verified')
    expect(S().deleteDocument(agentDoc).ok).toBe(false)
  })

  it('platform actions need an active, unexpired admin session', () => {
    for (const who of ['buyer', 'seller', 'A']) { as(who); expect(S().resetDemo().ok).toBe(false); expect(S().approveListing('p_031', 'u_agent2').ok).toBe(false) }
    S().logout(); expect(S().resetDemo().ok).toBe(false)
    as('seller')
    useStore.setState({ sessionExpiresAt: new Date(Date.now() - 1).toISOString() })
    expect(S().updateProperty('p_001', { price: 700_000 }).ok).toBe(false)
    as('seller')
    useStore.setState((s) => ({ users: s.users.map((u) => (u.id === 'u_seller' ? { ...u, active: false } : u)) }))
    expect(S().updateProperty('p_001', { price: 700_000 }).ok).toBe(false)
  })

  it('one-time codes: wrong code, too many attempts; password guessing is slowed down', async () => {
    const c = S().requestCode(ID.buyer, 'reset'); const good = c.ok ? c.message! : ''
    for (let i = 0; i < 5; i++) expect(S().checkCode(ID.buyer, 'reset', '1').ok).toBe(false)
    expect(S().checkCode(ID.buyer, 'reset', good).ok).toBe(false)
    for (let i = 0; i < 5; i++) await S().login(ID.daniel, 'Wrong1234')
    const r = await S().login(ID.daniel, 'Demo@1234')
    expect(r.ok ? '' : r.error).toMatch(/Too many wrong passwords/)
  })

  it('invalid listings are refused by the store, not only by the form', () => {
    as('seller')
    for (const bad of [{ price: -5 }, { price: NaN }, { title: '' }, { zip: 'abc' }, { videos: ['javascript:alert(1)'] }, { images: ['data:text/html,x'] }, { listingType: 'rent' as const, price: 500_000 }, { listingType: 'rent' as const, price: 2000, rental: { ...rental, leaseMonths: 0 } }]) {
      expect(S().addProperty(newListing(bad), 'submit').ok, JSON.stringify(bad)).toBe(false)
    }
  })
})

describe('Scenarios 8–9 and 12: who is notified', () => {
  it('8. a buyer inquiry: one alert each for the assigned agent and the owner', () => {
    as('sophia')
    const q = { propertyId: 'p_016', fromName: 'Fake Name', fromEmail: 'someone@else.com', fromUserId: 'u_buyer', message: 'Is the pool heated year-round?' }
    expect(sent(() => S().addInquiry(q))).toEqual(['u_agent4 inquiry.new', 'u_seller inquiry.new'])
    expect(S().inquiries[0]).toMatchObject({ fromUserId: 'u_buyer3', fromEmail: ID.sophia }) // identity can't be spoofed
    expect(S().addInquiry(q).ok).toBe(false) // double submit
    // the agent answers in the conversation → the inquiry is answered for the owner too
    as('marcus')
    const t = S().threads.find((x) => x.propertyId === 'p_016')!
    expect(sent(() => S().sendMessage(t.id, 'Yes, it is.'))).toEqual(['u_buyer3 message.new'])
    expect(S().inquiries[0]).toMatchObject({ replied: true, repliedBy: 'Marcus Lee' })
  })

  it('several messages make one unread alert, cleared by reading the conversation', () => {
    as('buyer'); for (const m of ['a', 'b', 'c']) S().sendMessage('t_01', m)
    const mine = () => S().notifications.filter((n) => n.userId === 'u_agent2')
    expect(mine()).toHaveLength(1)
    expect(mine()[0]).toMatchObject({ read: false, link: '/dashboard/messages?t=t_01' })
    as('A'); S().markThreadRead('t_01')
    expect(mine()[0].read).toBe(true)
  })

  it('9. viewing alerts reach only the participants, at the step that concerns them', () => {
    as('buyer'); S().signBuyerAgreement('u_agent3', 'Emily Carter')
    let id = ''
    expect(sent(() => { const r = S().requestAppointment({ propertyId: 'p_007', buyerId: 'u_buyer', agentId: 'u_agent3', date: future(3), time: '10:00' }); id = r.ok ? r.id! : ''; return r })).toEqual(['u_agent3 viewing.requested'])
    as('B')
    expect(sent(() => S().setAppointmentStatus(id, 'Confirmed'))).toEqual(['u_buyer viewing.confirmed', 'u_seller2 viewing.confirmed'])
    as('buyer')
    expect(sent(() => S().rescheduleAppointment(id, future(5), '11:00'))).toEqual(['u_agent3 viewing.changed', 'u_seller2 viewing.changed'])
    expect(sent(() => S().setAppointmentStatus(id, 'Cancelled'))).toEqual(['u_agent3 viewing.changed']) // not confirmed again, so the owner isn't involved
  })

  it('12. sale events notify the parties once, never the person who acted', () => {
    const u = as('daniel'); S().signBuyerAgreement('u_agent4', u.name)
    as('sophia'); S().signBuyerAgreement('u_agent4', 'Sophia Nguyen')
    expect(sent(() => S().submitOffer('p_011', 500_000, '', defaultTerms(500_000)))).toEqual(['u_agent4 offer.new', 'u_seller offer.new'])
    const id = S().offers[0].id
    as('marcus')
    expect(sent(() => S().reviewOffer(id))).toEqual(['u_buyer3 offer.reviewing'])
    expect(sent(() => S().counterOffer(id, 530_000, ''))).toEqual(['u_buyer3 offer.countered', 'u_seller offer.countered'])
    as('sophia')
    // Daniel's competing offer o_02 loses
    expect(sent(() => S().buyerRespondCounter(id, true))).toEqual(['u_agent4 deal.opened', 'u_buyer2 offer.outbid', 'u_seller deal.opened'])
    const d = S().deals[0]
    as('marcus')
    expect(sent(() => S().completeDealStep(d.id, 'earnest'))).toEqual(['u_buyer3 deal.step', 'u_seller deal.step'])
    S().completeDealStep(d.id, 'inspection')
    expect(S().notifications.filter((n) => n.userId === 'u_seller' && n.event === 'deal.step' && !n.read)).toHaveLength(1)
    as('sophia')
    expect(sent(() => S().failDealStep(d.id, 'appraisal', 'Came in low'))).toEqual(['u_agent4 deal.cancelled', 'u_seller deal.cancelled'])
  })

  it('listing events: admins act, the owner is told, only matching buyers are alerted, and only once', () => {
    as('buyer'); S().saveSearch('Austin', { city: 'Austin', listingType: 'sale' })
    as('daniel'); S().saveSearch('Boston', { city: 'Boston' })
    as('seller')
    let id = ''
    expect(sent(() => { const r = S().addProperty(newListing(), 'submit'); id = r.ok ? r.id! : ''; return r })).toEqual(['u_admin listing.submitted'])
    as('admin')
    expect(sent(() => S().approveListing(id, 'u_agent4'))).toEqual(['u_agent4 assignment.new_agent', 'u_buyer listing.match', 'u_seller listing.approved'])
    expect(sent(() => S().setPropertyStatus(id, 'Draft'))).toEqual(['u_agent4 listing.status', 'u_seller listing.status'])
    expect(sent(() => S().approveListing(id))).toEqual(['u_agent4 listing.approved', 'u_seller listing.approved']) // no second match alert
    as('buyer'); S().toggleSaved(id)
    as('marcus')
    expect(sent(() => S().updateProperty(id, { price: 600_000 }))).toEqual(['u_buyer listing.price', 'u_seller listing.price'])
    expect(sent(() => S().updateProperty(id, { title: 'QA Test Home II' }))).toEqual([])
  })

  it('registrations: buyers and sellers do not ping the admin; an agent does, after confirming the email', async () => {
    const reg = (role: 'buyer' | 'agent', email: string) => S().register({ name: 'New Person', email, role, password: 'Strong123', phone: '(512) 555-0100', city: 'Austin', state: 'TX', license: 'TX-9999', licenseState: 'TX' })
    await reg('buyer', 'nb@x.com'); const a = await reg('agent', 'na@x.com')
    expect(S().notifications).toHaveLength(0)
    const c = S().requestCode('na@x.com', 'verify')
    expect(sent(() => S().verifyUser(a.ok ? a.id! : '', c.ok ? c.message! : ''))).toEqual(['u_admin agent.license_pending'])
  })

  it('documents and announcements', async () => {
    const u = as('seller'); const hash = await sha256Text('deed')
    let id = ''
    expect(sent(() => { const r = S().addDocument({ name: 'deed.txt', category: 'Deeds', propertyId: 'p_001', ownerId: u.id, visibleTo: ['agent'], size: 4, mime: 'text/plain', hash, textContent: 'deed' }); id = r.ok ? r.id! : ''; return r })).toEqual(['u_admin document.uploaded'])
    expect(S().addDocument({ name: 'x.html', category: 'Deeds', ownerId: u.id, visibleTo: ['agent'], size: 4, mime: 'text/html', hash: await sha256Text('h') }).ok).toBe(false)
    expect(sent(() => { S().recordVerification(id, 'bad', true) })).toEqual([]) // demo button: no alarm
    expect(S().documents.find((d) => d.id === id)!.status).toBe('Registered')
    expect(sent(() => { S().recordVerification(id, hash) })).toEqual([])
    expect(sent(() => { S().recordVerification(id, 'bad') })).toEqual(['u_admin document.mismatch'])
    as('admin')
    expect(sent(() => S().reviewDocument(id, 'Approved'))).toEqual(['u_seller document.reviewed'])
    const who = sent(() => S().broadcast('all', 'Hello', 'Hello everybody'))
    expect(who).not.toContain('u_admin platform.announcement') // not the sender
    expect(who).toHaveLength(S().users.filter((x) => x.active).length - 1)
    S().logout()
    expect(sent(() => S().submitSupportRequest({ name: 'Visitor', email: 'v@x.com', phone: '', topic: 'Renting', message: 'How do I list my flat for rent?' }))).toEqual(['u_admin support.request'])
  })

  it('remaining events: CRM, agreements, declines, withdrawals, rejections, closing, role changes', async () => {
    const lead = { name: 'Walk In', email: 'walk@in.com', phone: '', source: 'Walk-in' as const, budget: 5e5, intent: 'Buy' as const, preferredCity: 'Miami', timeline: 'Immediately' as const, preApproved: false, stage: 'New Lead' as const, priority: 'Low' as const, score: 40, agentId: 'u_agent2' }
    as('A'); let l = ''
    expect(sent(() => S().addLead({ ...lead, email: 'self@in.com' }))).toEqual([]) // own action
    as('admin')
    expect(sent(() => { const r = S().addLead(lead); l = r.ok ? r.id! : ''; return r })).toEqual(['u_agent2 lead.new'])
    expect(sent(() => S().reassignLead(l, 'u_agent3'))).toEqual(['u_agent3 lead.assigned'])
    expect(sent(() => S().setPropertyStatus('p_031', 'Rejected', 'Photos missing'))).toEqual(['u_seller listing.rejected'])
    expect(S().setUserRole('u_seller3', 'buyer').ok).toBe(false) // owns listings
    as('buyer')
    expect(sent(() => S().signBuyerAgreement('u_agent3', 'Emily Carter'))).toEqual(['u_agent3 agreement.signed'])
    expect(sent(() => S().endBuyerAgreement(S().agreements[0].id))).toEqual(['u_agent3 agreement.ended'])
    expect(sent(() => S().withdrawOffer('o_01'))).toEqual(['u_agent2 offer.withdrawn', 'u_seller offer.withdrawn'])
    as('seller')
    expect(sent(() => S().rejectOffer('o_02', 'Too low'))).toEqual(['u_agent4 offer.declined', 'u_buyer2 offer.declined'])
    expect(sent(() => S().decideApplication('ra_01', false))).toEqual(['u_buyer3 rental.declined'])
    as('sophia'); S().submitApplication({ propertyId: 'p_022', monthlyIncome: 9000, moveInDate: future(40), occupants: 1, hasPets: false, employer: '', message: '' })
    expect(sent(() => S().withdrawApplication(S().applications[0].id))).toEqual(['u_agent5 rental.application_withdrawn', 'u_seller rental.application_withdrawn'])
    // the agent books for a client; the client is told, the agent isn't
    as('A')
    expect(S().requestAppointment({ propertyId: 'p_030', buyerId: 'u_buyer3', agentId: 'u_agent2', date: future(3), time: '10:00' }).ok).toBe(false) // not their client
    useStore.setState((s) => ({ agreements: [{ id: 'g', buyerId: 'u_buyer', agentId: 'u_agent2', kind: 'Non-exclusive touring agreement', feePct: 2, signedName: 'Emily Carter', signedAt: '', expiresAt: future(60), status: 'Active' }, ...s.agreements] }))
    let v = ''
    expect(sent(() => { const r = S().requestAppointment({ propertyId: 'p_030', buyerId: 'u_buyer', agentId: 'u_agent2', date: future(3), time: '15:00' }); v = r.ok ? r.id! : ''; return r })).toEqual(['u_buyer viewing.booked'])
    expect(sent(() => S().setAppointmentStatus(v, 'Declined'))).toEqual(['u_buyer viewing.declined'])
    expect(sent(() => S().shareRecommendations('u_buyer', '3 homes', 'Top pick'))).toEqual(['u_buyer recommendation.shared'])
    expect(S().shareRecommendations('u_buyer3', 'x', 'y').ok).toBe(false)
    // closing
    as('seller'); S().acceptOffer('o_03')
    as('marcus'); const d = S().deals[0]
    d.steps.slice(0, -1).forEach((st) => S().completeDealStep(d.id, st.key))
    expect(sent(() => S().completeDealStep(d.id, 'closing'))).toEqual(['u_buyer3 deal.closed', 'u_seller deal.closed'])
    // accounts
    await S().register({ name: 'New Agent', email: 'na@x.com', role: 'agent', password: 'Strong123', phone: '(512) 555-0100', city: 'Austin', state: 'TX', license: 'TX-9999', licenseState: 'TX' })
    as('admin'); const na = S().users.find((u) => u.email === 'na@x.com')!
    expect(sent(() => S().decideAgent(na.id, true))).toEqual([`${na.id} agent.approved`])
    expect(sent(() => S().setUserRole(na.id, 'buyer'))).toEqual([`${na.id} user.role_changed`])
  })

  it('users can only read or delete their own notifications', () => {
    as('buyer'); S().sendMessage('t_01', 'hi'); const n = S().notifications[0]
    S().markRead(n.id); S().deleteNotification(n.id)
    expect(S().notifications[0]).toMatchObject({ id: n.id, read: false })
  })

  it('every rule links each of its roles to a page that role may open', () => {
    for (const [event, r] of Object.entries(NOTIFICATION_RULES)) for (const role of r.roles) {
      const link = typeof r.link === 'string' ? r.link : (r.link as Record<string, string>)[role]
      expect(link, `${event} → ${role}`).toBeTruthy()
      const u = S().users.find((x) => x.role === role)!
      // "home saved/recommended/match" pages and property links are passed per event; the rest must be directly accessible
      if (event !== 'listing.price') expect(canAccessPath(u, link), `${event} → ${role} → ${link}`).toBe(true)
    }
  })
})

describe('Scenario 10: rental lifecycle', () => {
  const setup = () => {
    as('seller'); const r = S().addProperty(newListing({ title: 'QA Rental Flat', category: 'Apartment', listingType: 'rent', price: 2000, rental }), 'submit')
    as('admin'); const id = r.ok ? r.id! : ''; S().approveListing(id, 'u_agent4'); return id
  }
  const app = { monthlyIncome: 9000, moveInDate: future(20), occupants: 2, hasPets: false, employer: 'ACME', message: 'Hi' }

  it('10. create → inquiry → viewing (no buyer agreement) → application → lease → rent → maintenance → end → relist', () => {
    const id = setup()
    expect(P(id).rental).toEqual(rental)
    expect(P(id).hoaFee).toBeUndefined()
    as('sophia'); S().requestAppointment({ propertyId: id, buyerId: 'u_buyer3', agentId: 'u_agent4', date: future(4), time: '10:00' })
    as('daniel')
    expect(S().submitOffer(id, 2000, '', defaultTerms(2000)).ok).toBe(false) // sale flow doesn't apply
    expect(sent(() => S().addInquiry({ propertyId: id, fromName: '', fromEmail: '', message: 'Is parking included here?' }))).toEqual(['u_agent4 inquiry.new', 'u_seller inquiry.new'])
    expect(sent(() => S().requestAppointment({ propertyId: id, buyerId: 'u_buyer2', agentId: 'u_agent4', date: future(3), time: '10:00' }))).toEqual(['u_agent4 viewing.requested'])
    expect(S().submitApplication({ propertyId: id, ...app, hasPets: true }).ok).toBe(false) // no pets
    let a = ''
    expect(sent(() => { const r = S().submitApplication({ propertyId: id, ...app }); a = r.ok ? r.id! : ''; return r })).toEqual(['u_agent4 rental.application', 'u_seller rental.application'])
    // the assigned agent may decide; another agent may not
    as('A'); expect(S().decideApplication(a, true).ok).toBe(false)
    as('marcus')
    expect(sent(() => S().decideApplication(a, true))).toEqual(['u_buyer2 rental.approved', 'u_buyer3 listing.unavailable', 'u_seller rental.approved'])
    const lease = S().leases[0]
    expect(lease).toMatchObject({ propertyId: id, tenantId: 'u_buyer2', deposit: 3000, monthlyRent: 2000, status: 'Upcoming' })
    const end = new Date(app.moveInDate + 'T12:00'); end.setMonth(end.getMonth() + 6)
    expect(lease.endDate).toBe(isoDate(addDays(-1, end)))
    expect(P(id).status).toBe('Rented')
    expect(S().appointments.filter((x) => x.propertyId === id).every((x) => x.status === 'Cancelled')).toBe(true)
    expect(S().leads.find((l) => l.email === ID.daniel && l.propertyId === id)!.stage).toBe('Closed')
    // unavailable now: no applications, viewings, price or status changes
    as('sophia')
    expect(S().submitApplication({ propertyId: id, ...app }).ok).toBe(false)
    expect(S().requestAppointment({ propertyId: id, buyerId: 'u_buyer3', agentId: 'u_agent4', date: future(4), time: '12:00' }).ok).toBe(false)
    as('admin')
    expect(S().setPropertyStatus(id, 'Active').ok).toBe(false)
    expect(S().deleteProperty(id).ok).toBe(false)
    // tenancy starts
    useStore.setState((s) => ({ leases: s.leases.map((l) => (l.id === lease.id ? { ...l, startDate: isoDate(addDays(-2)) } : l)) }))
    S().syncRentSchedule()
    const pay = S().rentPayments.find((p) => p.leaseId === lease.id)!
    as('daniel')
    expect(sent(() => S().recordRentPayment(pay.id, 'Zelle'))).toEqual(['u_seller rental.rent_paid'])
    expect(sent(() => S().createMaintenance({ title: 'Heating is off', description: 'No heat since last night.', category: 'HVAC', priority: 'Urgent' }))).toEqual(['u_agent4 maintenance.new', 'u_seller maintenance.new'])
    as('marcus')
    expect(sent(() => S().updateMaintenance(S().maintenance[0].id, 'In Progress', 'Technician booked'))).toEqual(['u_buyer2 maintenance.update'])
    expect(S().endLease(lease.id).ok).toBe(false) // landlord's decision
    as('seller')
    expect(sent(() => S().endLease(lease.id))).toEqual(['u_agent4 rental.lease_ended', 'u_buyer2 rental.lease_ended'])
    expect(P(id).status).toBe('Draft')
    expect(S().setPropertyStatus(id, 'Under Review').ok).toBe(true)
  })

  it('rent is never due before the lease starts; late rent and expired leases are handled once', () => {
    const lease = { id: 'x', propertyId: 'p_025', landlordId: 'u_seller', tenantId: 'u_buyer', startDate: '2026-03-20', endDate: '2027-03-19', monthlyRent: 1000, deposit: 0, dueDay: 1, status: 'Active' as const, createdAt: '' }
    const s = buildRentSchedule(lease, [], new Date('2026-03-22T12:00'))
    expect(s).toHaveLength(1)
    expect(s[0]).toMatchObject({ dueDate: '2026-03-20', status: 'Due' })
    as('seller')
    useStore.setState((st) => ({ rentPayments: st.rentPayments.map((p) => (p.status === 'Paid' ? p : { ...p, status: 'Due', dueDate: isoDate(addDays(-9)) })) }))
    expect(sent(() => S().syncRentSchedule())).toEqual(['u_buyer rental.rent_late', 'u_seller rental.rent_late'])
    expect(sent(() => S().syncRentSchedule())).toEqual([])
    useStore.setState((st) => ({ leases: st.leases.map((l) => ({ ...l, endDate: isoDate(addDays(-1)) })) }))
    expect(sent(() => S().syncRentSchedule())).toEqual(['u_agent4 rental.lease_ended', 'u_buyer rental.lease_ended', 'u_seller rental.lease_ended'])
    expect(P('p_025').status).toBe('Draft')
    expect(sent(() => S().syncRentSchedule())).toEqual([])
  })
})

describe('Scenario 11: open house lifecycle', () => {
  it('11. schedule → register → reschedule → cancel → attendance, with the right people told', () => {
    const base = { propertyId: 'p_010', date: future(5), start: '13:00', end: '15:00', capacity: 2, notes: '' }
    as('buyer'); S().toggleSaved('p_010'); expect(S().createOpenHouse(base).ok).toBe(false)
    as('marcus')
    for (const bad of [{ capacity: NaN }, { capacity: 1.5 }, { end: '13:10' }, { start: '07:00' }, { date: isoDate(addDays(-1)) }, { propertyId: 'p_024' }]) expect(S().createOpenHouse({ ...base, ...bad }).ok, JSON.stringify(bad)).toBe(false)
    let id = ''
    expect(sent(() => { const r = S().createOpenHouse(base); id = r.ok ? r.id! : ''; return r })).toEqual(['u_buyer openhouse.scheduled', 'u_seller openhouse.scheduled'])
    expect(S().createOpenHouse({ ...base, propertyId: 'p_016' }).ok).toBe(false) // host can't be in two places
    as('daniel'); expect(sent(() => S().registerOpenHouse(id))).toEqual(['u_agent4 openhouse.registered'])
    as('buyer'); S().registerOpenHouse(id)
    as('sophia'); expect(S().registerOpenHouse(id).ok).toBe(false) // full
    as('buyer'); expect(sent(() => S().unregisterOpenHouse(id))).toEqual([])
    as('seller') // owner may manage an event the agent created
    expect(S().rescheduleOpenHouse(id, { ...base, capacity: 0 }).ok).toBe(false)
    expect(sent(() => S().rescheduleOpenHouse(id, { ...base, notes: 'Park in front' }))).toEqual([]) // nothing moved
    expect(sent(() => S().rescheduleOpenHouse(id, { ...base, date: future(6) }))).toEqual(['u_agent4 openhouse.changed', 'u_buyer2 openhouse.changed'])
    expect(S().markAttendance(id, 'u_buyer2', true).ok).toBe(false) // not yet
    // event day has passed
    useStore.setState((s) => ({ openHouses: s.openHouses.map((o) => (o.id === id ? { ...o, date: isoDate(addDays(-1)) } : o)) }))
    expect(S().markAttendance(id, 'u_buyer', true).ok).toBe(false) // not registered
    expect(S().markAttendance(id, 'u_buyer2', true).ok).toBe(true)
    expect(S().cancelOpenHouse(id).ok).toBe(false) // already over
    as('sophia'); expect(S().registerOpenHouse(id).ok).toBe(false)
    as('admin')
    expect(sent(() => S().cancelOpenHouse('oh_03'))).toEqual(['u_agent4 openhouse.cancelled', 'u_buyer3 openhouse.cancelled', 'u_seller openhouse.cancelled'])
  })

  it('going off the market or under contract closes the event', () => {
    as('seller'); expect(S().acceptOffer('o_03').ok).toBe(true) // p_023 has oh_03
    expect(S().openHouses.find((o) => o.id === 'oh_03')!.cancelled).toBe(true)
    as('daniel'); expect(S().registerOpenHouse('oh_03').ok).toBe(false)
  })
})

describe('Scenarios 13–14: consistency', () => {
  it('unpublishing or deleting closes open work and tells each buyer once', () => {
    as('seller')
    const who = sent(() => S().setPropertyStatus('p_001', 'Draft')) // viewing + offer (Emily), open house (Daniel)
    expect(who).toEqual(['u_agent2 listing.status', 'u_buyer listing.unavailable', 'u_buyer2 listing.unavailable'])
    expect(S().appointments.find((a) => a.id === 'a_01')!.status).toBe('Cancelled')
    expect(S().offers.find((o) => o.id === 'o_01')!.status).toBe('Rejected')
    expect(S().deleteProperty('p_022').ok).toBe(true)
    expect(S().applications.find((a) => a.id === 'ra_01')!.status).toBe('Declined')
    expect(S().leads.some((l) => l.propertyId === 'p_022')).toBe(false)
  })

  it('Sold, Rented and Pending come only from deals and leases', () => {
    as('admin')
    for (const st of ['Sold', 'Rented', 'Pending'] as const) expect(S().setPropertyStatus('p_022', st).ok).toBe(false)
  })

  it('every reference points to an existing record after a busy session', () => {
    as('admin'); S().reassignPropertyAgent('p_001', 'u_agent3'); S().assignAgentToSeller('u_seller', 'u_agent5', true); S().reassignPropertyAgent('p_011', 'u_agent2')
    as('seller'); S().acceptOffer('o_02'); S().deleteProperty('p_020')
    const s = S(), users = new Set(s.users.map((u) => u.id)), props = new Set(s.properties.map((p) => p.id)), leads = new Set(s.leads.map((l) => l.id))
    s.properties.forEach((p) => { expect(users.has(p.sellerId)).toBe(true); expect(p.agentId === '' || users.has(p.agentId)).toBe(true) })
    s.appointments.forEach((a) => { if (['Requested', 'Confirmed', 'Rescheduled'].includes(a.status)) expect(a.agentId).toBe(P(a.propertyId).agentId) })
    s.offers.forEach((o) => { if (['Submitted', 'Under Review', 'Countered', 'Accepted'].includes(o.status)) expect(o.agentId).toBe(P(o.propertyId).agentId) })
    s.deals.forEach((d) => { expect(props.has(d.propertyId)).toBe(true); expect(d.agentId).toBe(P(d.propertyId).agentId); expect(s.offers.some((o) => o.id === d.offerId)).toBe(true) })
    s.followUps.forEach((f) => { if (f.leadId) expect(leads.has(f.leadId), f.title).toBe(true) })
    s.leads.forEach((l) => { expect(users.has(l.agentId)).toBe(true); if (l.propertyId) expect(props.has(l.propertyId)).toBe(true) })
    s.notifications.forEach((n) => { expect(users.has(n.userId)).toBe(true); expect(Object.keys(NOTIFICATION_RULES)).toContain(n.event as NotificationEvent) })
  })

  it('data saved by the previous version keeps working', async () => {
    const raw = JSON.parse(JSON.stringify(testFixtureData())) as Record<string, unknown>
    delete raw.assignments; delete raw.supportRequests
    localStorage.setItem('estateverse-v3', JSON.stringify({ state: { ...raw, currentUserId: null, sessionExpiresAt: null, theme: 'light', seededDocs: true }, version: 3 }))
    useStore.setState({ assignments: [], supportRequests: [], properties: [] })
    localStorage.setItem('estateverse-v3', JSON.stringify({ state: { ...raw, currentUserId: null, sessionExpiresAt: null, theme: 'light', seededDocs: true }, version: 3 }))
    await useStore.persist.rehydrate()
    expect(S().properties).toHaveLength(32)
    as('admin'); expect(S().reassignPropertyAgent('p_001', 'u_agent3').ok).toBe(true)
    expect(S().assignments).toHaveLength(1)
  })
})
