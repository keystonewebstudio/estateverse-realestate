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

export function Logo({ light, className }: { light?: boolean; className?: string }) {
  return (
    <Link to="/" className={cn('group flex items-center gap-2.5', className)} aria-label="EstateVerse home">
      <svg viewBox="0 0 40 40" className="size-9 shrink-0" aria-hidden>
        <rect width="40" height="40" rx="11" className={light ? 'fill-white/10' : 'fill-navy-900 dark:fill-white/10'} />
        <path d="M10 28V18l10-7 10 7v10" fill="none" stroke="#cfa452" strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M16 28v-6h8v6" fill="none" stroke="#cfa452" strokeWidth="2.4" strokeLinejoin="round" />
        <circle cx="20" cy="17.5" r="1.8" fill="#8ec4bd" />
      </svg>
      <span className={cn('font-display text-[21px] font-semibold tracking-tight', light ? 'text-white' : 'text-fg')}>
        Estate<span className="text-gold-500 italic">Verse</span>
      </span>
    </Link>
  )
}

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
            <motion.span key={unread} initial={{ scale: 0.4 }} animate={{ scale: 1 }} className="absolute -top-0.5 -right-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-gold-400 px-1 text-[10px] font-bold text-navy-950 ring-2 ring-[var(--surface)]">
              {unread > 9 ? '9+' : unread}
            </motion.span>
          )}
        </Button>
      </DM.Trigger>
      <DM.Portal>
        <DM.Content align="end" sideOffset={8} className="z-50 w-[min(92vw,380px)] overflow-hidden rounded-2xl border border-line surface text-fg shadow-[var(--shadow-lift)]">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="text-sm font-bold">Notifications</p>
            <button onClick={markAll} className="flex items-center gap-1 text-xs font-semibold text-gold-600 hover:underline dark:text-gold-300">
              <CheckCheck className="size-3.5" /> Mark all read
            </button>
          </div>
          <div className="max-h-[380px] overflow-y-auto scrollbar-thin">
            {mine.length === 0 && <p className="px-4 py-10 text-center text-sm text-muted">You're all caught up.</p>}
            {mine.slice(0, 8).map((n) => (
              <div key={n.id} className={cn('group flex gap-3 border-b border-line px-4 py-3 transition hover:bg-[var(--surface-2)]', !n.read && 'bg-gold-50/60 dark:bg-gold-500/5')}>
                <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-gold-400')} />
                <button
                  className="min-w-0 flex-1 text-left"
                  onClick={() => {
                    markRead(n.id)
                    setOpen(false)
                    if (n.link) nav(n.link)
                  }}
                >
                  <p className="text-[13px] font-bold">{n.title}</p>
                  <p className="line-clamp-2 text-xs text-muted">{n.body}</p>
                  <p className="mt-1 text-[11px] text-muted">{timeAgo(n.at)}</p>
                </button>
                <button aria-label="Delete notification" onClick={() => del(n.id)} className="opacity-0 transition group-hover:opacity-100 focus:opacity-100">
                  <Trash2 className="size-3.5 text-muted hover:text-red-500" />
                </button>
              </div>
            ))}
          </div>
          <Link to="/dashboard/notifications" onClick={() => setOpen(false)} className="block py-2.5 text-center text-xs font-bold text-fg hover:bg-[var(--surface-2)]">
            View all notifications
          </Link>
        </DM.Content>
      </DM.Portal>
    </DM.Root>
  )
}

export function UserMenu({ light }: { light?: boolean }) {
  const user = useCurrentUser()
  const logout = useStore((s) => s.logout)
  const nav = useNavigate()
  if (!user) return null
  const item = 'flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm outline-none data-[highlighted]:bg-[var(--surface-2)]'
  return (
    <DM.Root>
      <DM.Trigger asChild>
        <button className={cn('flex items-center gap-2 rounded-full p-0.5 pr-2 transition', light ? 'hover:bg-white/10' : 'hover:bg-[var(--surface-2)]')} aria-label="Account menu">
          <Avatar name={user.name} src={user.avatar} size={34} />
          <span className={cn('hidden text-left text-[13px] leading-tight lg:block', light && 'text-white')}>
            <span className="block font-bold">{user.name.split(' ')[0]}</span>
            <span className={cn('block text-[11px]', light ? 'text-white/70' : 'text-muted')}>{ROLE_LABEL[user.role]}</span>
          </span>
        </button>
      </DM.Trigger>
      <DM.Portal>
        <DM.Content align="end" sideOffset={8} className="z-50 w-60 rounded-2xl border border-line surface p-1.5 text-fg shadow-[var(--shadow-lift)]">
          <div className="px-2.5 py-2">
            <p className="text-sm font-bold">{user.name}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
          </div>
          <DM.Separator className="my-1 h-px bg-[var(--border)]" />
          <DM.Item className={item} onSelect={() => nav('/dashboard')}><LayoutDashboard className="size-4" /> Dashboard</DM.Item>
          <DM.Item className={item} onSelect={() => nav('/dashboard/profile')}><UserCog className="size-4" /> Profile settings</DM.Item>
          <DM.Separator className="my-1 h-px bg-[var(--border)]" />
          <DM.Item className={cn(item, 'text-red-600 dark:text-red-400')} onSelect={() => { logout(); nav('/login') }}><LogOut className="size-4" /> Sign out</DM.Item>
        </DM.Content>
      </DM.Portal>
    </DM.Root>
  )
}
