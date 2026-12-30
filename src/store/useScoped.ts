import { useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useCurrentUser, useStore } from './useStore'
import { scopedData, type Db } from '@/lib/scope'

// raw data, use useScoped in pages
export const useDb = (): Db =>
  useStore(useShallow((s) => ({
    users: s.users, properties: s.properties, leads: s.leads, appointments: s.appointments, offers: s.offers, documents: s.documents, followUps: s.followUps, inquiries: s.inquiries,
    leases: s.leases, rentPayments: s.rentPayments, maintenance: s.maintenance, applications: s.applications, openHouses: s.openHouses, agreements: s.agreements, deals: s.deals,
    threads: s.threads, messages: s.messages,
  })))

// everything the signed-in user may see, already filtered
export function useScoped() {
  const db = useDb()
  const user = useCurrentUser()
  return useMemo(() => scopedData(db, user), [db, user])
}
