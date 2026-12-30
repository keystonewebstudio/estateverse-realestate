import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import { Toaster } from 'sonner'
import { STORAGE_KEY, useStore } from '@/store/useStore'
import { PublicLayout } from '@/components/layout/PublicLayout'
import { DashboardLayout, Gate } from '@/components/layout/DashboardLayout'
import Home from '@/pages/public/Home'
import Compare, { CompareView } from '@/pages/public/Compare'
import { About, AgentProfile, Agents, Contact, NotFound, Sell } from '@/pages/public/Info'
import { Marketplace } from '@/components/property/Marketplace'
import { AuthLayout, ForgotPassword, Login, Register } from '@/pages/auth/Auth'
import './App.css'

const Discover = lazy(() => import('@/pages/dashboard/Overview').then((m) => ({ default: m.Discover })))
const Overview = lazy(() => import('@/pages/dashboard/Overview').then((m) => ({ default: m.Overview })))
const Recommendations = lazy(() => import('@/pages/dashboard/Overview').then((m) => ({ default: m.Recommendations })))
const SavedList = lazy(() => import('@/pages/dashboard/Overview').then((m) => ({ default: m.SavedList })))
const Appointments = lazy(() => import('@/pages/dashboard/Transactions').then((m) => ({ default: m.Appointments })))
const Notifications = lazy(() => import('@/pages/dashboard/Transactions').then((m) => ({ default: m.Notifications })))
const Offers = lazy(() => import('@/pages/dashboard/Transactions').then((m) => ({ default: m.Offers })))
const Profile = lazy(() => import('@/pages/dashboard/Transactions').then((m) => ({ default: m.Profile })))
const Documents = lazy(() => import('@/pages/dashboard/Documents').then((m) => ({ default: m.Documents })))
const Verification = lazy(() => import('@/pages/dashboard/Documents').then((m) => ({ default: m.Verification })))
const InterestedBuyers = lazy(() => import('@/pages/dashboard/Seller').then((m) => ({ default: m.InterestedBuyers })))
const Inquiries = lazy(() => import('@/pages/dashboard/Seller').then((m) => ({ default: m.Inquiries })))
const ListingForm = lazy(() => import('@/pages/dashboard/Seller').then((m) => ({ default: m.ListingForm })))
const Listings = lazy(() => import('@/pages/dashboard/Seller').then((m) => ({ default: m.Listings })))
const Analytics = lazy(() => import('@/pages/dashboard/Agent').then((m) => ({ default: m.Analytics })))
const CalendarPage = lazy(() => import('@/pages/dashboard/Agent').then((m) => ({ default: m.CalendarPage })))
const FollowUps = lazy(() => import('@/pages/dashboard/Agent').then((m) => ({ default: m.FollowUps })))
const LeadDetail = lazy(() => import('@/pages/dashboard/Agent').then((m) => ({ default: m.LeadDetail })))
const Leads = lazy(() => import('@/pages/dashboard/Agent').then((m) => ({ default: m.Leads })))
const Pipeline = lazy(() => import('@/pages/dashboard/Agent').then((m) => ({ default: m.Pipeline })))
const ActivityLogs = lazy(() => import('@/pages/dashboard/Admin').then((m) => ({ default: m.ActivityLogs })))
const AiMonitoring = lazy(() => import('@/pages/dashboard/Admin').then((m) => ({ default: m.AiMonitoring })))
const PropertiesAdmin = lazy(() => import('@/pages/dashboard/Admin').then((m) => ({ default: m.PropertiesAdmin })))
const Reports = lazy(() => import('@/pages/dashboard/Admin').then((m) => ({ default: m.Reports })))
const Security = lazy(() => import('@/pages/dashboard/Admin').then((m) => ({ default: m.Security })))
const SystemConfig = lazy(() => import('@/pages/dashboard/Admin').then((m) => ({ default: m.SystemConfig })))
const UsersAdmin = lazy(() => import('@/pages/dashboard/Admin').then((m) => ({ default: m.UsersAdmin })))
const AgentRunner = lazy(() => import('@/pages/ai/AgentsCenter').then((m) => ({ default: m.AgentRunner })))
const AgentsCenter = lazy(() => import('@/pages/ai/AgentsCenter').then((m) => ({ default: m.AgentsCenter })))
const AISearchPage = lazy(() => import('@/pages/ai/AITools').then((m) => ({ default: m.AISearchPage })))
const AssistantPage = lazy(() => import('@/pages/ai/AITools').then((m) => ({ default: m.AssistantPage })))
const PublicAIPage = lazy(() => import('@/pages/ai/AITools').then((m) => ({ default: m.PublicAIPage })))
const ValuationPage = lazy(() => import('@/pages/ai/AITools').then((m) => ({ default: m.ValuationPage })))
const VisionPage = lazy(() => import('@/pages/ai/AITools').then((m) => ({ default: m.VisionPage })))
const LandlordRentals = lazy(() => import('@/pages/dashboard/Rentals').then((m) => ({ default: m.LandlordRentals })))
const TenantRental = lazy(() => import('@/pages/dashboard/Rentals').then((m) => ({ default: m.TenantRental })))
const Closings = lazy(() => import('@/pages/dashboard/Closings').then((m) => ({ default: m.Closings })))
const Agreements = lazy(() => import('@/pages/dashboard/Closings').then((m) => ({ default: m.Agreements })))
const OpenHouses = lazy(() => import('@/pages/dashboard/Modules').then((m) => ({ default: m.OpenHouses })))
const Messages = lazy(() => import('@/pages/dashboard/Modules').then((m) => ({ default: m.Messages })))
const SavedSearches = lazy(() => import('@/pages/dashboard/Modules').then((m) => ({ default: m.SavedSearches })))
const Team = lazy(() => import('@/pages/dashboard/Modules').then((m) => ({ default: m.Team })))
const Clients = lazy(() => import('@/pages/dashboard/Modules').then((m) => ({ default: m.Clients })))
const Calculators = lazy(() => import('@/pages/dashboard/Modules').then((m) => ({ default: m.Calculators })))
const PublicCalculators = lazy(() => import('@/pages/dashboard/Modules').then((m) => ({ default: m.PublicCalculators })))
const Announcements = lazy(() => import('@/pages/dashboard/Modules').then((m) => ({ default: m.Announcements })))
const DocumentReview = lazy(() => import('@/pages/dashboard/Documents').then((m) => ({ default: m.DocumentReview })))
const PropertyDetails = lazy(() => import('@/pages/public/PropertyDetails'))
const OpenHousesPage = lazy(() => import('@/pages/public/OpenHousesPage'))

// shown while a page is loading
function Loading() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-label="Loading">
      <div className="size-9 animate-spin rounded-full border-[3px] border-gold-200 border-t-gold-500" />
    </div>
  )
}

function Shell() {
  const theme = useStore((s) => s.theme)
  const ensureSeedDocs = useStore((s) => s.ensureSeedDocs)
  useEffect(() => { document.documentElement.classList.toggle('dark', theme === 'dark') }, [theme])
  useEffect(() => { void ensureSeedDocs() }, [ensureSeedDocs])
  useEffect(() => {
    // remove old v1 data, it had plain passwords
    try { localStorage.removeItem('estateverse-demo-v1') } catch { /* storage unavailable */ }
    // keep all open tabs in sync
    const onStorage = (e: StorageEvent) => { if (e.key === STORAGE_KEY) void useStore.persist.rehydrate() }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])
  return null
}

export default function App() {
  const theme = useStore((s) => s.theme)
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <Shell />
        <Suspense fallback={<Loading />}>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route index element={<Home />} />
            <Route path="buy" element={<Marketplace fixedType="sale" title="Homes for sale" key="buy" />} />
            <Route path="rent" element={<Marketplace fixedType="rent" title="Homes for rent" key="rent" />} />
            <Route path="properties" element={<Marketplace title="All properties" key="all" />} />
            <Route path="property/:id" element={<PropertyDetails />} />
            <Route path="open-houses" element={<OpenHousesPage />} />
            <Route path="compare" element={<Compare />} />
            <Route path="sell" element={<Sell />} />
            <Route path="agents" element={<Agents />} />
            <Route path="agents/:id" element={<AgentProfile />} />
            <Route path="ai-assistant" element={<PublicAIPage />} />
            <Route path="calculators" element={<PublicCalculators />} />
            <Route path="about" element={<About />} />
            <Route path="contact" element={<Contact />} />
            <Route path="*" element={<NotFound />} />
          </Route>
          <Route element={<AuthLayout />}>
            <Route path="login" element={<Login />} />
            <Route path="register" element={<Register />} />
            <Route path="forgot-password" element={<ForgotPassword />} />
            <Route path="reset-password" element={<Navigate to="/forgot-password" replace />} />
          </Route>
          <Route path="dashboard" element={<DashboardLayout />}>
            <Route index element={<Overview />} />
            <Route path="profile" element={<Gate path="profile"><Profile /></Gate>} />
            <Route path="notifications" element={<Gate path="notifications"><Notifications /></Gate>} />
            <Route path="messages" element={<Gate path="messages"><Messages /></Gate>} />
            <Route path="appointments" element={<Gate path="appointments"><Appointments /></Gate>} />
            <Route path="offers" element={<Gate path="offers"><Offers /></Gate>} />
            <Route path="documents" element={<Gate path="documents"><Documents /></Gate>} />
            <Route path="open-houses" element={<Gate path="open-houses"><OpenHouses /></Gate>} />
            <Route path="closings" element={<Gate path="closings"><Closings /></Gate>} />
            <Route path="agreements" element={<Gate path="agreements"><Agreements /></Gate>} />
            <Route path="calculators" element={<Gate path="calculators"><Calculators /></Gate>} />
            <Route path="verification" element={<Gate path="verification"><Verification /></Gate>} />
            <Route path="recommended" element={<Gate path="recommended"><Recommendations /></Gate>} />
            <Route path="compare" element={<Gate path="compare"><CompareView embedded /></Gate>} />
            <Route path="discover" element={<Gate path="discover"><Discover /></Gate>} />
            <Route path="saved" element={<Gate path="saved"><SavedList mode="saved" /></Gate>} />
            <Route path="saved-searches" element={<Gate path="saved-searches"><SavedSearches /></Gate>} />
            <Route path="recent" element={<Gate path="recent"><SavedList mode="recent" /></Gate>} />
            <Route path="my-rental" element={<Gate path="my-rental"><TenantRental /></Gate>} />
            <Route path="listings" element={<Gate path="listings"><Listings /></Gate>} />
            <Route path="listings/new" element={<Gate path="listings/new"><ListingForm key="new" /></Gate>} />
            <Route path="listings/:id/edit" element={<Gate path="listings/:id/edit"><ListingForm /></Gate>} />
            <Route path="inquiries" element={<Gate path="inquiries"><Inquiries /></Gate>} />
            <Route path="buyers" element={<Gate path="buyers"><InterestedBuyers /></Gate>} />
            <Route path="rentals" element={<Gate path="rentals"><LandlordRentals /></Gate>} />
            <Route path="leads" element={<Gate path="leads"><Leads /></Gate>} />
            <Route path="leads/:id" element={<Gate path="leads/:id"><LeadDetail /></Gate>} />
            <Route path="pipeline" element={<Gate path="pipeline"><Pipeline /></Gate>} />
            <Route path="qualification" element={<Gate path="qualification"><Navigate to="/dashboard/ai/agents/qualification" replace /></Gate>} />
            <Route path="follow-ups" element={<Gate path="follow-ups"><FollowUps /></Gate>} />
            <Route path="calendar" element={<Gate path="calendar"><CalendarPage /></Gate>} />
            <Route path="negotiations" element={<Gate path="negotiations"><Navigate to="/dashboard/offers?tab=negotiations" replace /></Gate>} />
            <Route path="analytics" element={<Gate path="analytics"><Analytics /></Gate>} />
            <Route path="clients" element={<Gate path="clients"><Clients /></Gate>} />
            <Route path="team" element={<Gate path="team"><Team /></Gate>} />
            <Route path="users" element={<Gate path="users"><UsersAdmin /></Gate>} />
            <Route path="properties" element={<Gate path="properties"><PropertiesAdmin /></Gate>} />
            <Route path="approvals" element={<Gate path="approvals"><PropertiesAdmin approvalsOnly key="appr" /></Gate>} />
            <Route path="document-review" element={<Gate path="document-review"><DocumentReview /></Gate>} />
            <Route path="security" element={<Gate path="security"><Security /></Gate>} />
            <Route path="logs" element={<Gate path="logs"><ActivityLogs /></Gate>} />
            <Route path="reports" element={<Gate path="reports"><Reports /></Gate>} />
            <Route path="ai-monitoring" element={<Gate path="ai-monitoring"><AiMonitoring /></Gate>} />
            <Route path="config" element={<Gate path="config"><SystemConfig /></Gate>} />
            <Route path="announcements" element={<Gate path="announcements"><Announcements /></Gate>} />
            <Route path="ai/agents" element={<Gate path="ai/agents"><AgentsCenter /></Gate>} />
            <Route path="ai/agents/:key" element={<Gate path="ai/agents/:key"><AgentRunner /></Gate>} />
            <Route path="ai/assistant" element={<Gate path="ai/assistant"><AssistantPage /></Gate>} />
            <Route path="ai/search" element={<Gate path="ai/search"><AISearchPage /></Gate>} />
            <Route path="ai/valuation" element={<Gate path="ai/valuation"><ValuationPage /></Gate>} />
            <Route path="ai/vision" element={<Gate path="ai/vision"><VisionPage /></Gate>} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
        </Suspense>
        <Toaster position="bottom-right" theme={theme} richColors closeButton toastOptions={{ className: 'app-toast' }} />
      </BrowserRouter>
    </MotionConfig>
  )
}
