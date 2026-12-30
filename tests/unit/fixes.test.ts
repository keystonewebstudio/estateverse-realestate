import { beforeEach, describe, expect, it } from 'vitest'
import { buildRentSchedule, testFixtureData, useStore } from '@/store/useStore'
import { assistantReply, type AssistantContext } from '@/lib/ai/assistant'
import { recommend } from '@/lib/ai/recommend'
import { gallery, isStockPhoto } from '@/data/images'
import { addDays, isoDate, plural } from '@/lib/utils'

const S = () => useStore.getState()
const as = (email: string) => { S().logout(); if (!S().quickLogin(email).ok) throw new Error('login failed') }

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  useStore.setState({ ...testFixtureData(), currentUserId: null, sessionExpiresAt: null, seededDocs: true })
})

describe('views', () => {
  const views = () => S().properties.find((p) => p.id === 'p_001')!.views
  it('counts one view per visitor', () => {
    const start = views()
    S().viewProperty('p_001'); S().viewProperty('p_001')
    expect(views()).toBe(start + 1)
    as('buyer@estateverse.com')
    S().viewProperty('p_001'); S().viewProperty('p_001')
    expect(views()).toBe(start + 2)
    expect(S().recent.u_buyer[0]).toBe('p_001')
  })
  it('does not count the owner', () => {
    const start = views()
    useStore.setState({ currentUserId: S().properties.find((p) => p.id === 'p_001')!.sellerId, sessionExpiresAt: null })
    S().viewProperty('p_001')
    expect(views()).toBe(start)
  })
})

describe('follow-ups', () => {
  it('finishes old reminders when a lead is closed', () => {
    as('admin@estateverse.com')
    const lead = S().leads.find((l) => l.stage === 'Negotiation') ?? S().leads[0]
    useStore.setState((s) => ({ leads: s.leads.map((l) => (l.id === lead.id ? { ...l, stage: 'Negotiation' } : l)) }))
    S().addFollowUp({ leadId: lead.id, agentId: lead.agentId, title: `First contact: ${lead.name}`, channel: 'Call', dueDate: isoDate(addDays(1)), dueTime: '10:00' } as never)
    expect(S().moveLead(lead.id, 'Closed').ok).toBe(true)
    const open = S().followUps.filter((f) => f.leadId === lead.id && !f.done)
    expect(open.map((f) => f.title)).toEqual([`Closing gift & review request: ${lead.name}`])
  })
})

describe('recommendations', () => {
  it('keeps saved homes in the list', () => {
    const live = S().properties.filter((p) => p.status === 'Active')
    const pref = { budget: 800_000, city: 'Miami', category: 'Any', beds: 2, baths: 1, amenities: [], listingType: 'sale' as const }
    const top = recommend(live, pref)[0].property.id
    expect(recommend(live, pref, [top]).some((r) => r.property.id === top)).toBe(true)
  })
})

describe('assistant: open houses', () => {
  const ask = (q: string) => {
    const s = S()
    return assistantReply(q, { ...s, user: null, saved: [], preferences: undefined, lastPropertyIds: [] } as unknown as AssistantContext)
  }
  const put = (date: string) => useStore.setState((s) => ({
    openHouses: [{ id: 'oh_x', propertyId: s.properties.find((p) => p.status === 'Active')!.id, hostId: 'u_agent', date, start: '13:00', end: '23:59', capacity: 20, attendees: [], notes: '', cancelled: false, createdAt: '' }],
  }))
  const day = new Date().getDay()
  const weekend = isoDate(addDays(day === 0 ? 0 : 6 - day))
  it('lists the events of this weekend', () => {
    put(weekend)
    for (const q of ['open houses this weekend', 'Are there any open houses this weekend?', 'What are the open houses this weekend?']) {
      const r = ask(q)
      expect(r.text, q).toContain('open house this weekend')
      expect(r.propertyIds, q).toHaveLength(1)
    }
  })
  it('says so when there is none, and shows the next one', () => {
    put(isoDate(addDays(20)))
    expect(ask('open houses this weekend').text).toContain('No open houses this weekend')
    useStore.setState({ openHouses: [] })
    expect(ask('any open house in Miami').text).toContain('no upcoming open houses in Miami')
  })
  it('still explains how they work', () => {
    expect(ask('How do open houses work?').agent).toBe('Knowledge Base')
    expect(ask('What is an open house?').agent).toBe('Knowledge Base')
  })
})

it('knows sample photos from uploaded ones', () => {
  expect(gallery(3).every(isStockPhoto)).toBe(true)
  expect(isStockPhoto('data:image/jpeg;base64,abc')).toBe(false)
})

it('plural', () => {
  expect([plural(1, 'property', 'properties'), plural(2, 'lead')]).toEqual(['1 property', '2 leads'])
})

it('rent row is there from the morning of the 1st', () => {
  const lease = { id: 'x', propertyId: 'p_025', landlordId: 'u_seller', tenantId: 'u_buyer', startDate: '2026-11-01', endDate: '2027-10-31', monthlyRent: 1000, deposit: 0, dueDay: 1, status: 'Active' as const, createdAt: '' }
  expect(buildRentSchedule(lease, [], new Date('2027-01-01T08:00')).map((r) => r.period)).toEqual(['November 2026', 'December 2026', 'January 2027'])
})
