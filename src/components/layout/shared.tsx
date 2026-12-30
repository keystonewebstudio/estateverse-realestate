import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import * as DM from '@radix-ui/react-dropdown-menu'
import { AnimatePresence, motion } from 'framer-motion'
import { Bell, CheckCheck, LayoutDashboard, LogOut, Moon, Sun, Trash2, UserCog } from 'lucide-react'
import { useCurrentUser, useStore } from '@/store/useStore'
import { Button } from '@/components/ui/button'
import { Avatar } from '@/components/ui/misc'
import { cn, timeAgo } from '@/lib/utils'
import { ROLE_LABEL } from '@/config/nav'
import './shared.css'

export function Logo({ light, className }: { light?: boolean; className?: string }) {
  return (
    <Link to="/" className={cn('group logo-estateverse-home-link', className)} aria-label="EstateVerse home">
      <svg viewBox="0 0 40 40" className="logo-icon" aria-hidden>
        <rect width="40" height="40" rx="11" className={light ? 'logo-box-on' : 'logo-box-off'} />
        <path d="M10 28V18l10-7 10 7v10" fill="none" stroke="#cfa452" strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M16 28v-6h8v6" fill="none" stroke="#cfa452" strokeWidth="2.4" strokeLinejoin="round" />
        <circle cx="20" cy="17.5" r="1.8" fill="#8ec4bd" />
      </svg>
      <span className={cn('font-display logo-estate-label', light ? 'logo-estate-label-on' : 'logo-estate-label-off')}>
        Estate<span className="logo-verse-label">Verse</span>
      </span>
    </Link>
  )
}

// light / dark switch
export function ThemeToggle({ className, light }: { className?: string; light?: boolean }) {
  const theme = useStore((s) => s.theme)
  const toggle = useStore((s) => s.toggleTheme)
  return (
    <Button variant={light ? 'glass' : 'ghost'} size="icon" onClick={toggle} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`} className={className}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={theme} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.2 }}>
          {theme === 'light' ? <Moon className="size-[18px]" /> : <Sun className="size-[18px]" />}
        </motion.span>
      </AnimatePresence>
    </Button>
  )
}

// bell icon with unread count
export function NotificationBell({ light }: { light?: boolean }) {
  const user = useCurrentUser()
  const all = useStore((s) => s.notifications)
  const markRead = useStore((s) => s.markRead)
  const markAll = useStore((s) => s.markAllRead)
  const del = useStore((s) => s.deleteNotification)
  const nav = useNavigate()
  const mine = useMemo(() => all.filter((n) => n.userId === user?.id), [all, user?.id])
  const unread = mine.filter((n) => !n.read).length
  const [open, setOpen] = useState(false)
  if (!user) return null
  return (
    <DM.Root open={open} onOpenChange={setOpen}>
      <DM.Trigger asChild>
        <Button variant={light ? 'glass' : 'ghost'} size="icon" className="relative" aria-label={`Notifications, ${unread} unread`}>
          <Bell className="size-[18px]" />
          {unread > 0 && (
            <motion.span key={unread} initial={{ scale: 0.4 }} animate={{ scale: 1 }} className="notification-bell-badge">
              {unread > 9 ? '9+' : unread}
            </motion.span>
          )}
        </Button>
      </DM.Trigger>
      <DM.Portal>
        <DM.Content align="end" sideOffset={8} className="notification-bell-menu">
          <div className="notification-bell-notifications-row">
            <p className="shared-text">Notifications</p>
            <button onClick={markAll} className="notification-bell-mark-all-read-btn">
              <CheckCheck className="size-3.5" /> Mark all read
            </button>
          </div>
          <div className="notification-bell-scroll">
            {mine.length === 0 && <p className="notification-bell-youre-all-caught-note">You're all caught up.</p>}
            {mine.slice(0, 8).map((n) => (
              <div key={n.id} className={cn('group notification-bell-row', !n.read && 'notification-bell-row-on')}>
                <span className={cn('notification-bell-label', n.read ? 'notification-bell-label-on' : 'notification-bell-label-off')} />
                <button
                  className="notification-bell-btn"
                  onClick={() => {
                    markRead(n.id)
                    setOpen(false)
                    if (n.link) nav(n.link)
                  }}
                >
                  <p className="notification-bell-text">{n.title}</p>
                  <p className="notification-bell-note">{n.body}</p>
                  <p className="notification-bell-note-2">{timeAgo(n.at)}</p>
                </button>
                <button aria-label="Delete notification" onClick={() => del(n.id)} className="notification-bell-delete-notification-btn">
                  <Trash2 className="notification-bell-trash2-icon" />
                </button>
              </div>
            ))}
          </div>
          <Link to="/dashboard/notifications" onClick={() => setOpen(false)} className="notification-bell-view-all-notifications-link">
            View all notifications
          </Link>
        </DM.Content>
      </DM.Portal>
    </DM.Root>
  )
}

// avatar menu in the header
export function UserMenu({ light }: { light?: boolean }) {
  const user = useCurrentUser()
  const logout = useStore((s) => s.logout)
  const nav = useNavigate()
  if (!user) return null
  const item = 'flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm outline-none data-[highlighted]:bg-[var(--surface-2)]'
  return (
    <DM.Root>
      <DM.Trigger asChild>
        <button className={cn('user-menu-account-menu-btn', light ? 'user-menu-account-menu-btn-on' : 'user-menu-account-menu-btn-off')} aria-label="Account menu">
          <Avatar name={user.name} src={user.avatar} size={34} />
          <span className={cn('user-menu-label', light && 'user-menu-label-on')}>
            <span className="user-menu-label-2">{user.name.split(' ')[0]}</span>
            <span className={cn('user-menu-label-3', light ? 'user-menu-label-3-on' : 'user-menu-label-3-off')}>{ROLE_LABEL[user.role]}</span>
          </span>
        </button>
      </DM.Trigger>
      <DM.Portal>
        <DM.Content align="end" sideOffset={8} className="user-menu">
          <div className="user-menu-box">
            <p className="shared-text">{user.name}</p>
            <p className="user-menu-note">{user.email}</p>
          </div>
          <DM.Separator className="user-menu-box-2" />
          <DM.Item className={item} onSelect={() => nav('/dashboard')}><LayoutDashboard className="size-4" /> Dashboard</DM.Item>
          <DM.Item className={item} onSelect={() => nav('/dashboard/profile')}><UserCog className="size-4" /> Profile settings</DM.Item>
          <DM.Separator className="user-menu-box-2" />
          <DM.Item className={cn(item, 'text-red-600 dark:text-red-400')} onSelect={() => { logout(); nav('/login') }}><LogOut className="size-4" /> Sign out</DM.Item>
        </DM.Content>
      </DM.Portal>
    </DM.Root>
  )
}
