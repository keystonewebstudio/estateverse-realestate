import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Menu, X, Mail, Phone, MapPin } from 'lucide-react'
import { Logo, NotificationBell, ThemeToggle, UserMenu } from './shared'
import { Button, buttonVariants } from '@/components/ui/button'
import { useCurrentUser, useStore } from '@/store/useStore'
import { cn } from '@/lib/utils'

const LINKS = [
  { to: '/', label: 'Home' },
  { to: '/buy', label: 'Buy' },
  { to: '/rent', label: 'Rent' },
  { to: '/sell', label: 'Sell' },
  { to: '/agents', label: 'Find an Agent' },
  { to: '/ai-assistant', label: 'AI Assistant' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
]

function Navbar() {
  const { pathname } = useLocation()
  const user = useCurrentUser()
  const isHome = pathname === '/'
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  useEffect(() => { setOpen(false) }, [pathname])
  const transparent = isHome && !scrolled && !open
  return (
    <header className={cn('fixed inset-x-0 top-0 z-40 transition-all duration-300', transparent ? 'bg-transparent' : 'border-b border-line bg-[var(--surface)]/90 backdrop-blur-xl')}>
      <nav className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-5 lg:px-8" aria-label="Main">
        <Logo light={transparent} />
        <ul className="hidden items-center gap-0.5 xl:flex">
          {LINKS.map((l) => (
            <li key={l.to}>
              <NavLink
                to={l.to}
                end={l.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'relative rounded-lg px-3 py-2 text-[13.5px] font-semibold transition-colors',
                    transparent ? 'text-white/80 hover:text-white' : 'text-muted hover:text-fg',
                    isActive && (transparent ? 'text-white' : 'text-fg'),
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {l.label}
                    {isActive && <motion.span layoutId="nav-underline" className="absolute inset-x-3 -bottom-0.5 h-[2px] rounded bg-gold-400" />}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-1.5">
          <ThemeToggle light={transparent} />
          {user ? (
            <>
              <NotificationBell light={transparent} />
              <UserMenu light={transparent} />
            </>
          ) : (
            <div className="hidden items-center gap-1.5 sm:flex">
              <Link to="/login" className={buttonVariants({ variant: transparent ? 'glass' : 'ghost' })}>Login</Link>
              <Link to="/register" className={buttonVariants({ variant: 'gold' })}>Get Started</Link>
            </div>
          )}
          <Button variant={transparent ? 'glass' : 'ghost'} size="icon" className="xl:hidden" onClick={() => setOpen((o) => !o)} aria-label="Toggle menu" aria-expanded={open}>
            {open ? <X /> : <Menu />}
          </Button>
        </div>
      </nav>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden border-t border-line surface xl:hidden">
            <ul className="grid gap-1 px-5 py-4">
              {LINKS.map((l, i) => (
                <motion.li key={l.to} initial={{ x: -10, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: i * 0.03 }}>
                  <NavLink to={l.to} end={l.to === '/'} className={({ isActive }) => cn('block rounded-xl px-3 py-2.5 text-[15px] font-semibold', isActive ? 'surface-2 text-fg' : 'text-muted')}>
                    {l.label}
                  </NavLink>
                </motion.li>
              ))}
              {!user && (
                <li className="mt-2 grid grid-cols-2 gap-2">
                  <Link to="/login" className={buttonVariants({ variant: 'outline' })}>Login</Link>
                  <Link to="/register" className={buttonVariants({ variant: 'gold' })}>Get Started</Link>
                </li>
              )}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}

function Footer() {
  return (
    <footer className="mt-24 bg-navy-950 text-white/80">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 lg:grid-cols-12 lg:px-8">
        <div className="lg:col-span-6">
          <Logo light />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/60">
            AI-powered real estate brokerage and property management for the American market — search, list, negotiate and verify with confidence.
          </p>
          <div className="mt-6 space-y-2 text-sm">
            <p className="flex items-center gap-2"><MapPin className="size-4 text-gold-400" /> 350 Fifth Avenue, Suite 4100, New York, NY 10118</p>
            <p className="flex items-center gap-2"><Phone className="size-4 text-gold-400" /> (212) 555-0100</p>
            <p className="flex items-center gap-2"><Mail className="size-4 text-gold-400" /> hello@estateverse.com</p>
          </div>
        </div>
        {[
          { h: 'Explore', l: [['Buy a home', '/buy'], ['Rent a home', '/rent'], ['Sell your home', '/sell'], ['All properties', '/properties']] },
          { h: 'Platform', l: [['AI Assistant', '/ai-assistant'], ['Calculators', '/calculators'], ['Find an Agent', '/agents'], ['Compare homes', '/compare'], ['Dashboard', '/dashboard']] },
          { h: 'Company', l: [['About', '/about'], ['Contact', '/contact'], ['Sign in', '/login'], ['Create account', '/register']] },
        ].map((c) => (
          <div key={c.h} className="lg:col-span-2">
            <p className="eyebrow mb-4 text-gold-300">{c.h}</p>
            <ul className="space-y-2.5 text-sm">
              {c.l.map(([label, to]) => (
                <li key={to}><Link to={to} className="text-white/70 transition hover:text-white">{label}</Link></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-6 text-xs text-white/50 sm:flex-row sm:justify-between lg:px-8">
          <p>© {new Date().getFullYear()} EstateVerse. Final Year Project demonstration — frontend only; listings and AI features use local demo data.</p>
          <p>Equal Housing Opportunity · Demo listings are fictional</p>
        </div>
      </div>
    </footer>
  )
}

export function PublicLayout() {
  const { pathname } = useLocation()
  const banner = useStore((s) => s.config.maintenanceBanner)
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:rounded-lg focus:bg-gold-400 focus:px-3 focus:py-2 focus:text-navy-950">Skip to content</a>
      <Navbar />
      {banner && <div className="fixed inset-x-0 top-[72px] z-30 bg-gold-400 py-1.5 text-center text-xs font-bold text-navy-950">Scheduled maintenance notice (demo banner enabled by admin)</div>}
      <motion.main id="main" key={pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className={pathname === '/' ? '' : 'pt-[72px]'}>
        <Outlet />
      </motion.main>
      <Footer />
    </div>
  )
}
