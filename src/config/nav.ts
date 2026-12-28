import type { LucideIcon } from 'lucide-react'
import {
  FileSignature,
  LayoutDashboard, Search, Sparkles, Heart, History, GitCompare, Bot, CalendarDays, HandCoins, FileText, Bell, UserCog, Building2, PlusSquare,
  MessageSquare, Users, ShieldCheck, Kanban, CalendarClock, ListTodo, BarChart3, Lightbulb, UserCheck, ClipboardCheck,
  ShieldAlert, ScrollText, FileBarChart, Activity, Settings, Calculator, ScanEye, Cpu, Briefcase, Mail, CalendarRange, KeyRound, BookmarkCheck,
  Contact, UsersRound, FileCheck2, Megaphone,
} from 'lucide-react'
import type { Role } from '@/types'

export interface NavItem { label: string; to: string; icon: LucideIcon; badgeKey?: 'notifications' | 'offers' | 'deals' | 'agentApprovals' | 'approvals' | 'leads' | 'messages' | 'rentals' | 'docReview' | 'inquiries' }
export interface NavGroup { label: string; items: NavItem[] }

const aiTools: NavGroup = {
  label: 'AI & Intelligence',
  items: [
    { label: 'AI Agents Center', to: '/dashboard/ai/agents', icon: Cpu },
    { label: 'AI Assistant', to: '/dashboard/ai/assistant', icon: Bot },
    { label: 'AI Property Search', to: '/dashboard/ai/search', icon: Sparkles },
    { label: 'Valuation', to: '/dashboard/ai/valuation', icon: Calculator },
    { label: 'Image Analysis', to: '/dashboard/ai/vision', icon: ScanEye },
  ],
}

export const NAV: Record<Role, NavGroup[]> = {
  buyer: [
    {
      label: 'Home search',
      items: [
        { label: 'Overview', to: '/dashboard', icon: LayoutDashboard },
        { label: 'Discover Properties', to: '/dashboard/discover', icon: Search },
        { label: 'Recommended', to: '/dashboard/recommended', icon: Lightbulb },
        { label: 'Saved Properties', to: '/dashboard/saved', icon: Heart },
        { label: 'Saved Searches', to: '/dashboard/saved-searches', icon: BookmarkCheck },
        { label: 'Recently Viewed', to: '/dashboard/recent', icon: History },
        { label: 'Compare', to: '/dashboard/compare', icon: GitCompare },
        { label: 'Open Houses', to: '/dashboard/open-houses', icon: CalendarRange },
      ],
    },
    {
      label: 'Transactions',
      items: [
        { label: 'Appointments', to: '/dashboard/appointments', icon: CalendarDays },
        { label: 'Buyer Agreements', to: '/dashboard/agreements', icon: FileSignature },
        { label: 'My Offers', to: '/dashboard/offers', icon: HandCoins, badgeKey: 'offers' },
        { label: 'Closings', to: '/dashboard/closings', icon: KeyRound, badgeKey: 'deals' },
        { label: 'My Rental', to: '/dashboard/my-rental', icon: KeyRound },
        { label: 'Documents', to: '/dashboard/documents', icon: FileText },
        { label: 'Calculators', to: '/dashboard/calculators', icon: Calculator },
      ],
    },
    aiTools,
    { label: 'Account', items: [{ label: 'Messages', to: '/dashboard/messages', icon: Mail, badgeKey: 'messages' }, { label: 'Notifications', to: '/dashboard/notifications', icon: Bell, badgeKey: 'notifications' }, { label: 'Profile Settings', to: '/dashboard/profile', icon: UserCog }] },
  ],
  seller: [
    {
      label: 'Listings',
      items: [
        { label: 'Overview', to: '/dashboard', icon: LayoutDashboard },
        { label: 'My Listings', to: '/dashboard/listings', icon: Building2 },
        { label: 'Add Property', to: '/dashboard/listings/new', icon: PlusSquare },
        { label: 'Inquiries', to: '/dashboard/inquiries', icon: MessageSquare, badgeKey: 'inquiries' },
        { label: 'Interested Buyers', to: '/dashboard/buyers', icon: Users },
        { label: 'Open Houses', to: '/dashboard/open-houses', icon: CalendarRange },
      ],
    },
    {
      label: 'Deals & rentals',
      items: [
        { label: 'Offers & Counter-Offers', to: '/dashboard/offers', icon: HandCoins, badgeKey: 'offers' },
        { label: 'Closings', to: '/dashboard/closings', icon: KeyRound, badgeKey: 'deals' },
        { label: 'Appointments', to: '/dashboard/appointments', icon: CalendarDays },
        { label: 'Rentals & Tenants', to: '/dashboard/rentals', icon: KeyRound, badgeKey: 'rentals' },
        { label: 'Documents', to: '/dashboard/documents', icon: FileText },
        { label: 'Verification Records', to: '/dashboard/verification', icon: ShieldCheck },
        { label: 'Calculators', to: '/dashboard/calculators', icon: Calculator },
      ],
    },
    aiTools,
    { label: 'Account', items: [{ label: 'Messages', to: '/dashboard/messages', icon: Mail, badgeKey: 'messages' }, { label: 'Notifications', to: '/dashboard/notifications', icon: Bell, badgeKey: 'notifications' }, { label: 'Profile', to: '/dashboard/profile', icon: UserCog }] },
  ],
  agent: [
    {
      label: 'CRM',
      items: [
        { label: 'Overview', to: '/dashboard', icon: LayoutDashboard },
        { label: 'Leads', to: '/dashboard/leads', icon: Users, badgeKey: 'leads' },
        { label: 'CRM Pipeline', to: '/dashboard/pipeline', icon: Kanban },
        { label: 'Follow-Ups', to: '/dashboard/follow-ups', icon: ListTodo },
        { label: 'Clients', to: '/dashboard/clients', icon: Contact },
        { label: 'Broker Team', to: '/dashboard/team', icon: UsersRound },
      ],
    },
    {
      label: 'Operations',
      items: [
        { label: 'My Properties', to: '/dashboard/listings', icon: Briefcase },
        { label: 'Inquiries', to: '/dashboard/inquiries', icon: MessageSquare, badgeKey: 'inquiries' },
        { label: 'Rentals', to: '/dashboard/rentals', icon: KeyRound, badgeKey: 'rentals' },
        { label: 'Appointments', to: '/dashboard/appointments', icon: CalendarDays },
        { label: 'Calendar', to: '/dashboard/calendar', icon: CalendarClock },
        { label: 'Open Houses', to: '/dashboard/open-houses', icon: CalendarRange },
        { label: 'Buyer Agreements', to: '/dashboard/agreements', icon: FileSignature },
        { label: 'Offers', to: '/dashboard/offers', icon: HandCoins, badgeKey: 'offers' },
        { label: 'Closings', to: '/dashboard/closings', icon: KeyRound, badgeKey: 'deals' },
        { label: 'AI Recommendations', to: '/dashboard/recommended', icon: Lightbulb },
        { label: 'Analytics', to: '/dashboard/analytics', icon: BarChart3 },
        { label: 'Documents', to: '/dashboard/documents', icon: FileText },
      ],
    },
    aiTools,
    { label: 'Account', items: [{ label: 'Messages', to: '/dashboard/messages', icon: Mail, badgeKey: 'messages' }, { label: 'Notifications', to: '/dashboard/notifications', icon: Bell, badgeKey: 'notifications' }, { label: 'Profile', to: '/dashboard/profile', icon: UserCog }] },
  ],
  admin: [
    {
      label: 'Platform',
      items: [
        { label: 'Overview', to: '/dashboard', icon: LayoutDashboard },
        { label: 'User Management', to: '/dashboard/users', icon: Users },
        { label: 'Agent Management', to: '/dashboard/users?role=agent', icon: UserCheck, badgeKey: 'agentApprovals' },
        { label: 'Seller Management', to: '/dashboard/users?role=seller', icon: Building2 },
      ],
    },
    {
      label: 'Content & Trust',
      items: [
        { label: 'Property Management', to: '/dashboard/properties', icon: Briefcase },
        { label: 'Listing Approvals', to: '/dashboard/approvals', icon: ClipboardCheck, badgeKey: 'approvals' },
        { label: 'Appointments', to: '/dashboard/appointments', icon: CalendarDays },
        { label: 'Open Houses', to: '/dashboard/open-houses', icon: CalendarRange },
        { label: 'Offers', to: '/dashboard/offers', icon: HandCoins, badgeKey: 'offers' },
        { label: 'Closings', to: '/dashboard/closings', icon: KeyRound, badgeKey: 'deals' },
        { label: 'Document Review', to: '/dashboard/document-review', icon: FileCheck2, badgeKey: 'docReview' },
        { label: 'Document Verification', to: '/dashboard/verification', icon: ShieldCheck },
        { label: 'Rentals Oversight', to: '/dashboard/rentals', icon: KeyRound },
        { label: 'Security Monitoring', to: '/dashboard/security', icon: ShieldAlert },
        { label: 'Activity Logs', to: '/dashboard/logs', icon: ScrollText },
        { label: 'Reports', to: '/dashboard/reports', icon: FileBarChart },
      ],
    },
    {
      label: 'System',
      items: [
        { label: 'Announcements', to: '/dashboard/announcements', icon: Megaphone },
        { label: 'AI Service Monitoring', to: '/dashboard/ai-monitoring', icon: Activity },
        { label: 'AI Agents Center', to: '/dashboard/ai/agents', icon: Cpu },
        { label: 'System Configuration', to: '/dashboard/config', icon: Settings },
        { label: 'Messages', to: '/dashboard/messages', icon: Mail, badgeKey: 'messages' },
        { label: 'Notifications', to: '/dashboard/notifications', icon: Bell, badgeKey: 'notifications' },
        { label: 'Profile', to: '/dashboard/profile', icon: UserCog },
      ],
    },
  ],
}

export const ROLE_LABEL: Record<Role, string> = { buyer: 'Buyer / Tenant', seller: 'Seller / Landlord', agent: 'Agent / Broker', admin: 'Administrator' }
